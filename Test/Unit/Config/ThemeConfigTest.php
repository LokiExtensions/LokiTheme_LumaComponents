<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Config;

use LokiTheme\LumaComponents\Config\ThemeConfig;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\View\DesignInterface;
use Magento\Framework\View\Design\ThemeInterface;
use Magento\Store\Model\ScopeInterface;
use PHPUnit\Framework\Attributes\DataProvider;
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
        $theme->method('getThemePath')->willReturnOnConsecutiveCalls('Magento/luma', 'Magento/luma', 'Magento/blank');
        $design = $this->createMock(DesignInterface::class);
        $design->method('getDesignTheme')->willReturn($theme);
        $scopeConfig = $this->createMock(ScopeConfigInterface::class);
        $scopeConfig->method('getValue')
            ->with('LokiTheme_LumaComponents/general/themes', ScopeInterface::SCOPE_STORE)
            ->willReturn('Magento/luma');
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

    public static function ancestries(): array
    {
        return [
            'Luma itself' => [['Magento/luma'], true],
            'blank itself' => [['Magento/blank'], true],
            'child of Luma' => [['Loki/luma', 'Magento/luma', 'Magento/blank'], true],
            'child of blank' => [['Loki/tailwind', 'Magento/blank'], true],
            'no parent' => [['Loki/fylgja'], false],
            'Hyva child' => [['Loki/hyva-dev', 'Hyva/default-csp', 'Hyva/reset'], false],
        ];
    }

    #[DataProvider('ancestries')]
    public function testOnlyThemesDerivedFromBlankOrLumaAreModified(array $paths, bool $expected): void
    {
        $theme = null;
        foreach (array_reverse($paths) as $path) {
            $child = $this->createMock(ThemeInterface::class);
            $child->method('getThemePath')->willReturn($path);
            $child->method('getParentTheme')->willReturn($theme);
            $theme = $child;
        }

        $design = $this->createMock(DesignInterface::class);
        $design->method('getDesignTheme')->willReturn($theme);
        $scopeConfig = $this->createMock(ScopeConfigInterface::class);
        $scopeConfig->method('getValue')->willReturn($paths[0]);

        self::assertSame($expected, (new ThemeConfig($design, $scopeConfig))->modifyCurrentTheme());
    }

    public function testTheShippedDefaultNamesOnlyAThemeThatDerivesFromLuma(): void
    {
        $config = simplexml_load_file(dirname(__DIR__, 3) . '/etc/config.xml');

        self::assertSame('Loki/luma', (string)$config->default->LokiTheme_LumaComponents->general->themes);
    }
}
