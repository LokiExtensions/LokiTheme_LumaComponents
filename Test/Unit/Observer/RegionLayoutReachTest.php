<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Observer\ApplyLayoutHandles;
use Magento\Framework\Event\Observer;
use Magento\Framework\View\Layout\ProcessorInterface;
use Magento\Framework\View\LayoutInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class RegionLayoutReachTest extends TestCase
{
    public static function pagesWithCountrySelect(): array
    {
        $routes = [
            'customer_account_create',
            'customer_address_form',
            'checkout_cart_index',
            'multishipping_checkout_register',
            'multishipping_checkout_address_newshipping',
            'multishipping_checkout_address_newbilling',
            'multishipping_checkout_address_editaddress',
            'multishipping_checkout_address_editshipping',
            'multishipping_checkout_address_editbilling',
        ];

        return array_combine($routes, array_map(static fn (string $route): array => [$route], $routes));
    }

    /**
     * @dataProvider pagesWithCountrySelect
     */
    #[DataProvider('pagesWithCountrySelect')]
    public function testRegionScriptIsReachedFromTheRouteHandle(string $route): void
    {
        $handles = $this->getAppliedHandles(['default', $route]);

        self::assertTrue($this->definesRegionBlock($handles), $route);
    }

    public function testEveryRegionUpdateBelongsToARouteHandle(): void
    {
        $routes = array_keys(self::pagesWithCountrySelect());
        foreach (glob(dirname(__DIR__, 3) . '/view/frontend/layout/loki_theme_*.xml') as $file) {
            if (str_contains((string)file_get_contents($file), 'handle="loki_theme_luma_regions"')) {
                self::assertContains(substr(basename($file, '.xml'), strlen('loki_theme_')), $routes);
            }
        }
    }

    private function getAppliedHandles(array $routeHandles): array
    {
        $added = [];
        $update = $this->createMock(ProcessorInterface::class);
        $update->method('getHandles')->willReturn($routeHandles);
        $update->method('addHandle')->willReturnCallback(function (string $handle) use (&$added, $update) {
            $added[] = $handle;

            return $update;
        });
        $layout = $this->createMock(LayoutInterface::class);
        $layout->method('getUpdate')->willReturn($update);
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(true);
        (new ApplyLayoutHandles($activation, $layout))->execute(new Observer());

        return $added;
    }

    private function definesRegionBlock(array $handles): bool
    {
        foreach ($handles as $handle) {
            $file = dirname(__DIR__, 3) . '/view/frontend/layout/' . $handle . '.xml';
            if (!is_file($file)) {
                continue;
            }

            $xml = simplexml_load_file($file);
            if ($xml->xpath('//block[@name="loki.script.component.regions"]')) {
                return true;
            }

            $included = array_map(static fn ($update) => (string)$update['handle'], $xml->xpath('//update'));
            if ($included && $this->definesRegionBlock($included)) {
                return true;
            }
        }

        return false;
    }
}
