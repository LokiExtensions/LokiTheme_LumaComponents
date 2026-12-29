<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Config;

use LokiTheme\LumaComponents\Config\ReplacementConfig;
use Magento\Framework\Module\Manager;
use PHPUnit\Framework\TestCase;

class ReplacementConfigTest extends TestCase
{
    public function testCompleteInventoryWithEnabledCompanionsIsReady(): void
    {
        $modules = $this->createMock(Manager::class);
        $modules->method('isEnabled')->willReturn(true);
        $inventory = array_fill_keys(ReplacementConfig::REQUIRED_FEATURES, [basename(__FILE__)]);
        $subject = new ReplacementConfig($modules, $inventory);

        self::assertTrue($subject->isReady());
        self::assertSame([], $subject->getMissingRequirements());
    }

    public function testMissingInventoryDoesNotActivateStorefront(): void
    {
        $modules = $this->createMock(Manager::class);
        $modules->method('isEnabled')->willReturn(true);
        $subject = new ReplacementConfig($modules);

        self::assertFalse($subject->isReady());
        self::assertSame(
            array_map(
                static fn (string $feature): string => 'replacement:' . $feature,
                ReplacementConfig::REQUIRED_FEATURES
            ),
            $subject->getMissingRequirements()
        );
    }

    public function testAccountWidgetsAreGatedWithoutRequiringOptionalModules(): void
    {
        foreach (['recaptcha', 'dob', 'password'] as $feature) {
            self::assertContains($feature, ReplacementConfig::REQUIRED_FEATURES);
        }
        self::assertSame([], preg_grep('~ReCaptcha~', ReplacementConfig::REQUIRED_MODULES));
    }

    public function testRequiredModulesCoverCompanionsAndLayoutDependencies(): void
    {
        self::assertSame(
            [
                'Loki_Base',
                'LokiCheckout_Core',
                'LokiCheckout_Csp',
                'LokiCheckout_Luma',
                'Magento_Swatches',
                'Yireo_CspUtilities',
            ],
            ReplacementConfig::REQUIRED_MODULES
        );
    }

    public function testEveryDisabledCompanionIsReported(): void
    {
        foreach (ReplacementConfig::REQUIRED_MODULES as $disabledModule) {
            $modules = $this->createMock(Manager::class);
            $modules->method('isEnabled')->willReturnCallback(
                static fn (string $module): bool => $module !== $disabledModule
            );
            $inventory = array_fill_keys(ReplacementConfig::REQUIRED_FEATURES, ['a']);
            $subject = new ReplacementConfig($modules, $inventory);

            self::assertSame(['module:' . $disabledModule], $subject->getMissingRequirements());
            self::assertFalse($subject->isReady());
        }
    }
}
