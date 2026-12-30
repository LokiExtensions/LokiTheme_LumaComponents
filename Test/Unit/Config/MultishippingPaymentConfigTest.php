<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Config;

use LokiTheme\LumaComponents\Config\MultishippingPaymentConfig;
use Magento\Framework\View\Element\BlockFactory;
use Magento\Multishipping\Block\Checkout\Billing;
use Magento\Payment\Model\MethodInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class MultishippingPaymentConfigTest extends TestCase
{
    public static function methods(): array
    {
        return [
            'none' => [[], false],
            'offline only' => [['checkmo', 'purchaseorder', 'banktransfer', 'cashondelivery', 'free'], false],
            'scripted among offline' => [['checkmo', 'braintree'], true],
            'unknown' => [['vendor_gateway'], true],
        ];
    }

    /**
     * @dataProvider methods
     */
    #[DataProvider('methods')]
    public function testAnyMethodThatIsNotKnownOfflineNeedsLegacyForms(array $codes, bool $expected): void
    {
        $methods = array_map(function (string $code): MethodInterface {
            $method = $this->createMock(MethodInterface::class);
            $method->method('getCode')->willReturn($code);

            return $method;
        }, $codes);
        $billing = $this->createMock(Billing::class);
        $billing->method('getMethods')->willReturn($methods);
        $blockFactory = $this->createMock(BlockFactory::class);
        $blockFactory->method('createBlock')->with(Billing::class)->willReturn($billing);

        self::assertSame($expected, (new MultishippingPaymentConfig($blockFactory))->requiresLegacyForms());
    }
}
