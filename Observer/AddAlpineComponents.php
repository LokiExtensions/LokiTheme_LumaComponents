<?php declare(strict_types=1);

namespace LokiTheme\LumaComponents\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use Magento\Framework\App\State as AppState;
use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;
use Magento\Framework\View\Element\AbstractBlock;

class AddAlpineComponents implements ObserverInterface
{
    public function __construct(
        private readonly ActivationConfig $activationConfig,
        private readonly AppState $appState,
        private array $componentDefinitions = []
    ) {
    }

    public function execute(Observer $observer): void
    {
        if (!$this->activationConfig->isActive()) {
            return;
        }

        $block = $observer->getEvent()->getBlock();
        $componentName = $this->componentDefinitions[(string)$block->getNameInLayout()] ?? false;
        if ($componentName === false) {
            return;
        }

        $transport = $observer->getEvent()->getTransport();
        $html = (string)$transport->getHtml();
        $transport->setHtml($this->addComponentNameToHtml($html, $componentName, $block));
    }

    private function addComponentNameToHtml(
        string $html,
        string $componentName,
        AbstractBlock $block
    ): string {
        $additional = 'x-data="'.$componentName.'"';

        $blockId = str_replace('.', '-', $block->getNameInLayout());
        if (false === str_contains($html, ' id="' . $blockId . '"')) {
            $additional .= ' id="' . $blockId . '"';
        }

        if ($this->isDeveloperMode()) {
            $additional .= ' x-title="' . $blockId . '"';
        }

        return preg_replace('/^\s*+<[a-z][a-z0-9-]*+/i', '$0 ' . $additional, $html, 1) ?? $html;
    }

    private function isDeveloperMode(): bool
    {
        return $this->appState->getMode() === AppState::MODE_DEVELOPER;
    }
}
