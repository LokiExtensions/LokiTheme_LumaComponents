<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Config;

use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\View\DesignInterface;
use Magento\Store\Model\ScopeInterface;

class ThemeConfig
{
    public function __construct(
        private readonly DesignInterface $design,
        private readonly ScopeConfigInterface $scopeConfig,
    ) {
    }

    public function getThemes(): array
    {
        $themeNames = (string)$this->scopeConfig->getValue(
            'LokiTheme_LumaComponents/general/themes',
            ScopeInterface::SCOPE_STORE
        );

        return array_values(array_filter(array_map(
            static fn (string $theme): string => trim($theme, " \f\n\r\t\v\x00"),
            explode(',', $themeNames)
        ), static fn (string $theme): bool => $theme !== ''));
    }

    public function modifyCurrentTheme(): bool
    {
        return in_array($this->design->getDesignTheme()->getThemePath(), $this->getThemes(), true);
    }
}
