<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Config;

use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\Module\Manager;
use Magento\Store\Model\ScopeInterface;

class BraintreeConfig
{
    private const WALLET_FLAGS = [
        'payment/braintree_paypal/active',
        'payment/braintree_applepay/active',
        'payment/braintree_googlepay/active',
    ];

    public function __construct(
        private readonly Manager $moduleManager,
        private readonly ScopeConfigInterface $scopeConfig
    ) {
    }

    public function isInstalled(): bool
    {
        return $this->moduleManager->isEnabled('PayPal_Braintree');
    }

    public function hasStorefrontWallet(): bool
    {
        if (!$this->isInstalled()) {
            return false;
        }

        foreach (self::WALLET_FLAGS as $path) {
            if ($this->scopeConfig->isSetFlag($path, ScopeInterface::SCOPE_STORE)) {
                return true;
            }
        }

        return false;
    }
}
