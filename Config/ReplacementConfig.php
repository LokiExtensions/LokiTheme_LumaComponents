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
        'Yireo_PageCacheCspNonceRegenerator',
    ];

    public function __construct(
        private readonly Manager $moduleManager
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

        return $missing;
    }
}
