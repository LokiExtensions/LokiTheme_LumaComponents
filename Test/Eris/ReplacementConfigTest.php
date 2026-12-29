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

    public function testOmittingAnyRequiredFeatureAlwaysPreventsActivation(): void
    {
        $this->forAll(Generators::elements(...ReplacementConfig::REQUIRED_FEATURES))
            ->then(function (string $feature): void {
                $modules = $this->createMock(Manager::class);
                $modules->method('isEnabled')->willReturn(true);
                $inventory = array_fill_keys(ReplacementConfig::REQUIRED_FEATURES, [basename(__FILE__)]);
                unset($inventory[$feature]);
                $subject = new ReplacementConfig($modules, $inventory);

                self::assertFalse($subject->isReady());
                self::assertSame(['replacement:' . $feature], $subject->getMissingRequirements());
            });
    }
}
