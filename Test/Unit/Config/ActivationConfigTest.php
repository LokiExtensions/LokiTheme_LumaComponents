<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Config;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Config\ReplacementConfig;
use LokiTheme\LumaComponents\Config\ThemeConfig;
use PHPUnit\Framework\TestCase;

class ActivationConfigTest extends TestCase
{
    public function testIncompleteReplacementContractKeepsNativeStorefront(): void
    {
        $theme = $this->createMock(ThemeConfig::class);
        $theme->method('modifyCurrentTheme')->willReturn(true);
        $replacement = $this->createMock(ReplacementConfig::class);
        $replacement->method('isReady')->willReturn(false);

        self::assertFalse((new ActivationConfig($theme, $replacement))->isActive());
    }

    public function testUnconfiguredThemeKeepsNativeStorefront(): void
    {
        $theme = $this->createMock(ThemeConfig::class);
        $theme->method('modifyCurrentTheme')->willReturn(false);
        $replacement = $this->createMock(ReplacementConfig::class);
        $replacement->expects(self::never())->method('isReady');

        self::assertFalse((new ActivationConfig($theme, $replacement))->isActive());
    }

    public function testCompleteConfiguredStorefrontActivates(): void
    {
        $theme = $this->createMock(ThemeConfig::class);
        $theme->method('modifyCurrentTheme')->willReturn(true);
        $replacement = $this->createMock(ReplacementConfig::class);
        $replacement->method('isReady')->willReturn(true);

        self::assertTrue((new ActivationConfig($theme, $replacement))->isActive());
    }
}
