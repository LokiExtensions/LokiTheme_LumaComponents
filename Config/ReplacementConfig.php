<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Config;

use Magento\Framework\Module\Manager;

class ReplacementConfig
{
    public const REQUIRED_MODULES = [
        'Loki_Base',
        'LokiCheckout_Core',
        'LokiCheckout_Csp',
        'LokiCheckout_Luma',
        'Magento_Swatches',
        'Yireo_CspUtilities',
    ];

    public const REQUIRED_FEATURES = [
        'catalog',
        'search',
        'configurable',
        'bundle',
        'grouped',
        'downloadable',
        'swatches',
        'cart',
        'checkout',
        'customer',
        'wishlist',
        'compare',
        'reviews',
        'contact',
        'newsletter',
        'captcha',
        'giftmessages',
        'msrp',
        'recaptcha',
        'dob',
        'password',
    ];

    public function __construct(
        private readonly Manager $moduleManager,
        private readonly array $replacementFiles = []
    ) {
    }

    public function isReady(): bool
    {
        return $this->getMissingRequirements() === [];
    }

    public function getMissingRequirements(): array
    {
        $missing = [];
        foreach (self::REQUIRED_MODULES as $module) {
            if (!$this->moduleManager->isEnabled($module)) {
                $missing[] = 'module:' . $module;
            }
        }

        foreach (self::REQUIRED_FEATURES as $feature) {
            if (empty($this->replacementFiles[$feature])) {
                $missing[] = 'replacement:' . $feature;
            }
        }

        return $missing;
    }
}
