<?php declare(strict_types=1);

namespace LokiTheme\LumaComponents\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;

class AddJsComponents implements ObserverInterface
{
    public function __construct(
        private readonly ActivationConfig $activationConfig,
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
        $transport->setHtml($this->addComponentNameToHtml($html, $componentName));
    }

    private function addComponentNameToHtml(
        string $html,
        string $componentName,
    ): string {
        $additional = 'data-js-component="'.$componentName.'"';

        return preg_replace('/^\s*+<[a-z][a-z0-9-]*+/i', '$0 ' . $additional, $html, 1) ?? $html;
    }
}
