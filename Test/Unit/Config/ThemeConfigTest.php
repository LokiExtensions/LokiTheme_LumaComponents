<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Config;

use LokiTheme\LumaComponents\Config\ThemeConfig;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\View\DesignInterface;
use Magento\Framework\View\Design\ThemeInterface;
use Magento\Store\Model\ScopeInterface;
use PHPUnit\Framework\TestCase;

class ThemeConfigTest extends TestCase
{
    public function testUnsetStoreConfigurationHasNoThemes(): void
    {
        $scopeConfig = $this->createMock(ScopeConfigInterface::class);
        $scopeConfig->method('getValue')->willReturn(null);

        self::assertSame([], (new ThemeConfig($this->createMock(DesignInterface::class), $scopeConfig))->getThemes());
    }

    public function testThemeChangesDoNotLeakBetweenStoreEmulations(): void
    {
        $theme = $this->createMock(ThemeInterface::class);
        $theme->method('getThemePath')->willReturnOnConsecutiveCalls('Loki/luma', 'Magento/luma');
        $design = $this->createMock(DesignInterface::class);
        $design->method('getDesignTheme')->willReturn($theme);
        $scopeConfig = $this->createMock(ScopeConfigInterface::class);
        $scopeConfig->method('getValue')
            ->with('LokiTheme_LumaComponents/general/themes', ScopeInterface::SCOPE_STORE)
            ->willReturn('Loki/luma');
        $config = new ThemeConfig($design, $scopeConfig);

        self::assertTrue($config->modifyCurrentTheme());
        self::assertFalse($config->modifyCurrentTheme());
    }

    public function testConfiguredThemePathsAreIndividuallyTrimmed(): void
    {
        $design = $this->createMock(DesignInterface::class);
        $scopeConfig = $this->createMock(ScopeConfigInterface::class);
        $scopeConfig->method('getValue')->willReturn(', Loki/luma, , Loki/base , ,');

        self::assertSame(['Loki/luma', 'Loki/base'], (new ThemeConfig($design, $scopeConfig))->getThemes());
    }
}
