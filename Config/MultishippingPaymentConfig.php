<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Config;

use Magento\Framework\View\Element\BlockFactory;
use Magento\Multishipping\Block\Checkout\Billing;

class MultishippingPaymentConfig
{
    private const OFFLINE_METHODS = ['banktransfer', 'cashondelivery', 'checkmo', 'free', 'purchaseorder'];

    public function __construct(
        private readonly BlockFactory $blockFactory
    ) {
    }

    public function requiresLegacyForms(): bool
    {
        /** @var Billing $billing */
        $billing = $this->blockFactory->createBlock(Billing::class);
        foreach ($billing->getMethods() as $method) {
            if (!in_array($method->getCode(), self::OFFLINE_METHODS, true)) {
                return true;
            }
        }

        return false;
    }
}
