<?php declare(strict_types=1);

namespace LokiTheme\LumaComponents\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;

class RemoveLegacyHtmlBindings implements ObserverInterface
{
    private const LEGACY_HINT = '~data-(?:bind|mage-init)\s*+=|x-magento-init|<!--\s*+/?ko\b'
        . '|\b(?:require(?:js)?(?:\.config)?|define)\s*+\(~i';

    private const ATTRIBUTES = '(?:[^>"\']++|"[^"]*+"|\'[^\']*+\')*+';

    private const TOKENS = '~<!--.*?-->'
        . '|(?<open><(?<raw>script|style|textarea|title)(?=[\\s/>])' . self::ATTRIBUTES . '>)'
        . '(?<body>.*?)(?<close></\k<raw>\\s*+>)'
        . '|<[a-z][^\\s/>]*+' . self::ATTRIBUTES . '>~is';

    private const ATTRIBUTE = '~(?<space>\s*+)(?<name>[^\s"\'>/=]++)'
        . '(?:\s*+=\s*+(?:"(?<double>[^"]*+)"|\'(?<single>[^\']*+)\'|(?<bare>[^\s>]++)))?+~';

    private const POPUP_URL = '~"popupWindow".*?"windowURL"\s*+:\s*+"(?<url>https?://[^"<>]++)"~s';

    private const LEGACY_CODE = '~^(?:\s++|//[^\n]*+|/\*.*?\*/)*+(?:require(?:js)?(?:\.config)?|define)\s*+\(~s';

    public function __construct(
        private readonly ActivationConfig $activationConfig
    ) {
    }

    public function execute(Observer $observer): void
    {
        if (!$this->activationConfig->isActive()) {
            return;
        }

        $transport = $observer->getEvent()->getTransport();
        $html = (string)$transport->getHtml();
        if (preg_match(self::LEGACY_HINT, $html) !== 1) {
            return;
        }

        $transport->setHtml($this->removeBindings($html));
    }

    private function removeBindings(string $html): string
    {
        return preg_replace_callback(self::TOKENS, function (array $match): string {
            $token = $match[0];
            if (str_starts_with($token, '<!--')) {
                return preg_match('~^<!--\s*+(?:ko\s|/ko\s*+-->)~', $token) === 1 ? '' : $token;
            }

            if (($match['raw'] ?? '') === '') {
                return $this->removeAttributes($token);
            }

            if (strtolower($match['raw']) === 'script' && $this->isLegacyScript($match['open'], $match['body'])) {
                return '';
            }

            return $this->removeAttributes($match['open']) . $match['body'] . $match['close'];
        }, $html) ?? $html;
    }

    private function restorePopupLink(string $tag): string
    {
        if (!str_starts_with(strtolower($tag), '<a') || preg_match(self::POPUP_URL, $tag, $popup) !== 1) {
            return $tag;
        }

        return str_replace(' href="#"', ' href="' . $popup['url'] . '" target="_blank" rel="noopener"', $tag);
    }

    private function removeAttributes(string $tag): string
    {
        return preg_replace_callback(
            self::ATTRIBUTE,
            static function (array $match): string {
                $name = strtolower($match['name']);
                $value = ($match['double'] ?? '') . ($match['single'] ?? '');
                if ($name === 'data-mage-init' && str_contains($value, 'redirectUrl')) {
                    return str_replace($match['name'], 'data-loki-redirect', $match[0]);
                }

                return in_array($name, ['data-bind', 'data-mage-init'], true) ? '' : $match[0];
            },
            $this->restorePopupLink($tag)
        ) ?? $tag;
    }

    private function isLegacyScript(string $openingTag, string $body): bool
    {
        preg_match_all(self::ATTRIBUTE, $openingTag, $matches, PREG_SET_ORDER);
        $attributes = [];
        foreach ($matches as $match) {
            $value = ($match['double'] ?? '') . ($match['single'] ?? '') . ($match['bare'] ?? '');
            // phpcs:ignore Magento2.Functions.DiscouragedFunction -- Magento escapes script types as entities
            $attributes[strtolower($match['name'])] = html_entity_decode($value, ENT_QUOTES | ENT_HTML5);
        }

        $type = strtolower($attributes['type'] ?? '');
        if ($type === 'text/x-magento-init') {
            return true;
        }

        if (isset($attributes['src']) || !in_array($type, ['', 'text/javascript', 'application/javascript'], true)) {
            return false;
        }

        return preg_match(self::LEGACY_CODE, $body) === 1;
    }
}
