<?php declare(strict_types=1);

namespace LokiTheme\LumaComponents\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;
use Magento\Framework\View\LayoutInterface;

class ApplyLayoutHandles implements ObserverInterface
{
    public function __construct(
        private readonly ActivationConfig $activationConfig,
        private readonly LayoutInterface $layout,
    ) {
    }

    public function execute(Observer $observer): void
    {
        if (!$this->activationConfig->isActive()) {
            return;
        }

        foreach ($this->layout->getUpdate()->getHandles() as $handle) {
            if (!str_starts_with($handle, 'loki_theme_')) {
                $this->layout->getUpdate()->addHandle('loki_theme_' . $handle);
            }
        }

        $this->layout->getUpdate()->addHandle('loki_theme_remove_legacy_js');
    }
}
