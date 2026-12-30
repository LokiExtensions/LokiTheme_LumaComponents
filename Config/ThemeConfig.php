<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Config;

use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\View\DesignInterface;
use Magento\Framework\View\Design\ThemeInterface;
use Magento\Store\Model\ScopeInterface;

class ThemeConfig
{
    private const BASE_THEMES = ['Magento/blank', 'Magento/luma'];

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
        $theme = $this->design->getDesignTheme();

        return in_array($theme->getThemePath(), $this->getThemes(), true) && $this->derivesFromLuma($theme);
    }

    private function derivesFromLuma(ThemeInterface $theme): bool
    {
        for (; $theme !== null; $theme = $theme->getParentTheme()) {
            if (in_array($theme->getThemePath(), self::BASE_THEMES, true)) {
                return true;
            }
        }

        return false;
    }
}
