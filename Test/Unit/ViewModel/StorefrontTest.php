<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\ViewModel;

use LokiTheme\LumaComponents\ViewModel\Storefront;
use Magento\Catalog\Helper\Product\Compare;
use Magento\Directory\Helper\Data as DirectoryHelper;
use Magento\Framework\Pricing\PriceCurrencyInterface;
use Magento\Framework\Serialize\Serializer\Json;
use Magento\Quote\Model\Quote\Address;
use Magento\Tax\Helper\Data as TaxHelper;
use PHPUnit\Framework\TestCase;

class StorefrontTest extends TestCase
{
    public function testShippingPriceAppliesTaxDisplayAndCurrency(): void
    {
        $address = $this->createMock(Address::class);
        $tax = $this->createMock(TaxHelper::class);
        $tax->method('displayShippingPriceIncludingTax')->willReturn(true);
        $tax->expects(self::once())->method('getShippingPrice')->with(5.0, true, $address)->willReturn(6.0);
        $currency = $this->createMock(PriceCurrencyInterface::class);
        $currency->expects(self::once())->method('convertAndFormat')->with(6.0, false)->willReturn('$6.00');

        self::assertSame('$6.00', $this->create($tax, $currency)->getShippingPrice(5.0, $address));
    }

    public function testCompareClearPostDataComesFromHelper(): void
    {
        $compare = $this->createMock(Compare::class);
        $compare->method('getPostDataClearList')->willReturn('{"action":"clear"}');

        self::assertSame('{"action":"clear"}', $this->create(compare: $compare)->getCompareClearPostData());
    }

    public function testDecodeAlwaysReturnsAnArray(): void
    {
        $subject = $this->create();

        self::assertSame(['a' => 1], $subject->decode('{"a":1}'));
        self::assertSame([], $subject->decode('1'));
    }

    public function testRegionJsonComesFromDirectoryHelper(): void
    {
        $directory = $this->createMock(DirectoryHelper::class);
        $directory->method('getRegionJson')->willReturn('{"US":{}}');

        self::assertSame('{"US":{}}', $this->create(directory: $directory)->getRegionJson());
    }

    private function create(
        ?TaxHelper $tax = null,
        ?PriceCurrencyInterface $currency = null,
        ?Compare $compare = null,
        ?DirectoryHelper $directory = null
    ): Storefront {
        return new Storefront(
            $tax ?? $this->createMock(TaxHelper::class),
            $currency ?? $this->createMock(PriceCurrencyInterface::class),
            $compare ?? $this->createMock(Compare::class),
            new Json(),
            $directory ?? $this->createMock(DirectoryHelper::class)
        );
    }
}
