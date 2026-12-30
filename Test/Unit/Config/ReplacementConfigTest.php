<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Config;

use LokiTheme\LumaComponents\Config\ReplacementConfig;
use Magento\Framework\Module\Manager;
use PHPUnit\Framework\TestCase;

class ReplacementConfigTest extends TestCase
{
    public function testEnabledCompanionsAreReady(): void
    {
        $modules = $this->createMock(Manager::class);
        $modules->method('isEnabled')->willReturn(true);
        $subject = new ReplacementConfig($modules);

        self::assertTrue($subject->isReady());
        self::assertSame([], $subject->getMissingRequirements());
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
                'Yireo_PageCacheCspNonceRegenerator',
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
            $subject = new ReplacementConfig($modules);

            self::assertSame(['module:' . $disabledModule], $subject->getMissingRequirements());
            self::assertFalse($subject->isReady());
        }
    }
}
