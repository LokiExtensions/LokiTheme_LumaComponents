<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;
use Magento\Framework\View\Element\Template;

class ReplaceMsrpTemplate implements ObserverInterface
{
    public function __construct(
        private readonly ActivationConfig $activationConfig
    ) {
    }

    public function execute(Observer $observer): void
    {
        $block = $observer->getEvent()->getBlock();
        if (!$block instanceof Template
            || $block->getTemplate() !== 'Magento_Msrp::product/price/msrp.phtml'
            || !$this->activationConfig->isActive()
        ) {
            return;
        }

        /** @phpstan-ignore-next-line The template of an existing block can only be replaced by its setter */
        $block->setTemplate('LokiTheme_LumaComponents::catalog/msrp.phtml');
    }
}
