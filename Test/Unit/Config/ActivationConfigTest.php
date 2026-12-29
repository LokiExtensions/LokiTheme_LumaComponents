<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Config;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Config\ReplacementConfig;
use LokiTheme\LumaComponents\Config\ThemeConfig;
use Magento\Framework\View\Design\ThemeInterface;
use Magento\Framework\View\DesignInterface;
use Magento\Store\Api\Data\StoreInterface;
use Magento\Store\Model\StoreManagerInterface;
use PHPUnit\Framework\TestCase;

class ActivationConfigTest extends TestCase
{
    private int $storeId = 1;

    private string $themePath = 'Loki/luma';

    public function testIncompleteReplacementContractKeepsNativeStorefront(): void
    {
        $theme = $this->createMock(ThemeConfig::class);
        $theme->method('modifyCurrentTheme')->willReturn(true);
        $replacement = $this->createMock(ReplacementConfig::class);
        $replacement->method('isReady')->willReturn(false);

        self::assertFalse($this->createSubject($theme, $replacement)->isActive());
    }

    public function testUnconfiguredThemeKeepsNativeStorefront(): void
    {
        $theme = $this->createMock(ThemeConfig::class);
        $theme->method('modifyCurrentTheme')->willReturn(false);
        $replacement = $this->createMock(ReplacementConfig::class);
        $replacement->expects(self::never())->method('isReady');

        self::assertFalse($this->createSubject($theme, $replacement)->isActive());
    }

    public function testCompleteConfiguredStorefrontActivates(): void
    {
        $theme = $this->createMock(ThemeConfig::class);
        $theme->method('modifyCurrentTheme')->willReturn(true);
        $replacement = $this->createMock(ReplacementConfig::class);
        $replacement->method('isReady')->willReturn(true);

        self::assertTrue($this->createSubject($theme, $replacement)->isActive());
    }

    public function testResultIsEvaluatedOncePerStoreAndTheme(): void
    {
        $theme = $this->createMock(ThemeConfig::class);
        $theme->expects(self::once())->method('modifyCurrentTheme')->willReturn(true);
        $replacement = $this->createMock(ReplacementConfig::class);
        $replacement->expects(self::once())->method('isReady')->willReturn(true);
        $subject = $this->createSubject($theme, $replacement);

        self::assertTrue($subject->isActive());
        self::assertTrue($subject->isActive());
    }

    public function testResultDoesNotLeakBetweenStoresOrThemes(): void
    {
        $theme = $this->createMock(ThemeConfig::class);
        $theme->expects(self::exactly(3))->method('modifyCurrentTheme')->willReturnCallback(
            fn (): bool => $this->storeId === 1 && $this->themePath === 'Loki/luma'
        );
        $replacement = $this->createMock(ReplacementConfig::class);
        $replacement->method('isReady')->willReturn(true);
        $subject = $this->createSubject($theme, $replacement);
        $results = [];

        foreach ([[1, 'Loki/luma'], [2, 'Loki/luma'], [1, 'Magento/luma'], [1, 'Loki/luma']] as $context) {
            [$this->storeId, $this->themePath] = $context;
            $results[] = $subject->isActive();
        }

        self::assertSame([true, false, false, true], $results);
    }

    public function testResetForgetsEarlierResults(): void
    {
        $theme = $this->createMock(ThemeConfig::class);
        $theme->method('modifyCurrentTheme')->willReturnOnConsecutiveCalls(true, false);
        $replacement = $this->createMock(ReplacementConfig::class);
        $replacement->method('isReady')->willReturn(true);
        $subject = $this->createSubject($theme, $replacement);

        self::assertTrue($subject->isActive());
        $subject->_resetState();
        self::assertFalse($subject->isActive());
    }

    private function createSubject(ThemeConfig $themeConfig, ReplacementConfig $replacementConfig): ActivationConfig
    {
        $store = $this->createMock(StoreInterface::class);
        $store->method('getId')->willReturnCallback(fn (): int => $this->storeId);
        $storeManager = $this->createMock(StoreManagerInterface::class);
        $storeManager->method('getStore')->willReturn($store);
        $theme = $this->createMock(ThemeInterface::class);
        $theme->method('getThemePath')->willReturnCallback(fn (): string => $this->themePath);
        $design = $this->createMock(DesignInterface::class);
        $design->method('getDesignTheme')->willReturn($theme);

        return new ActivationConfig($themeConfig, $replacementConfig, $storeManager, $design);
    }
}
