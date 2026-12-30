<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\ViewModel;

use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\View\Element\Block\ArgumentInterface;
use Magento\Store\Model\ScopeInterface;

class PayPalAgreement implements ArgumentInterface
{
    public function __construct(
        private readonly ScopeConfigInterface $scopeConfig
    ) {
    }

    public function isQuestionEnabled(): bool
    {
        return $this->scopeConfig->getValue(
            'payment/paypal_express/allow_ba_signup',
            ScopeInterface::SCOPE_STORE
        ) === 'ask';
    }
}
