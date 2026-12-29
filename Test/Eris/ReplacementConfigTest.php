<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Eris;

use Eris\Generators;
use Eris\TestTrait;
use LokiTheme\LumaComponents\Config\ReplacementConfig;
use Magento\Framework\Module\Manager;
use PHPUnit\Framework\TestCase;

class ReplacementConfigTest extends TestCase
{
    use TestTrait;

    public function testActivationRequiresExactlyTheDisabledCompanions(): void
    {
        $this->forAll(
            Generators::vector(count(ReplacementConfig::REQUIRED_MODULES), Generators::bool())
        )->then(function (array $enabled): void {
            $states = array_combine(ReplacementConfig::REQUIRED_MODULES, $enabled);
            $modules = $this->createMock(Manager::class);
            $modules->method('isEnabled')->willReturnCallback(
                static fn (string $module): bool => $states[$module]
            );
            $subject = new ReplacementConfig($modules);
            $expected = array_map(
                static fn (string $module): string => 'module:' . $module,
                array_keys($states, false, true)
            );

            self::assertSame($expected, $subject->getMissingRequirements());
            self::assertSame($expected === [], $subject->isReady());
        });
    }
}
