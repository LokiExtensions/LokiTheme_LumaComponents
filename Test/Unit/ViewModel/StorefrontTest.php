<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\ViewModel;

use LokiTheme\LumaComponents\ViewModel\Storefront;
use Magento\Catalog\Helper\Product\Compare;
use Magento\Checkout\Model\Session as CheckoutSession;
use Magento\Directory\Helper\Data as DirectoryHelper;
use Magento\Framework\GraphQl\Query\Uid;
use Magento\Framework\Pricing\PriceCurrencyInterface;
use Magento\Framework\Serialize\Serializer\Json;
use Magento\Quote\Model\Quote\Address;
use Magento\Quote\Model\QuoteIdToMaskedQuoteIdInterface;
use Magento\Store\Api\Data\StoreInterface;
use Magento\Store\Model\StoreManagerInterface;
use Magento\Tax\Helper\Data as TaxHelper;
use Magento\Tax\Model\Config as TaxConfig;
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

    public function testGuestCartIdIsTheMaskedIdOfTheSessionQuote(): void
    {
        $session = $this->createMock(CheckoutSession::class);
        $session->method('getQuoteId')->willReturn('42');
        $masked = $this->createMock(QuoteIdToMaskedQuoteIdInterface::class);
        $masked->expects(self::once())->method('execute')->with(42)->willReturn('masked');

        self::assertSame('masked', $this->create(session: $session, masked: $masked)->getGuestCartId());
    }

    public function testGuestCartIdIsEmptyWithoutQuote(): void
    {
        $masked = $this->createMock(QuoteIdToMaskedQuoteIdInterface::class);
        $masked->expects(self::never())->method('execute');

        self::assertSame('', $this->create(masked: $masked)->getGuestCartId());
    }

    public function testCartSubtotalDisplayFollowsTaxConfiguration(): void
    {
        $config = $this->createMock(TaxConfig::class);
        $config->method('displayCartSubtotalBoth')->willReturnOnConsecutiveCalls(true, false, false);
        $config->method('displayCartSubtotalInclTax')->willReturnOnConsecutiveCalls(true, false);
        $tax = $this->createMock(TaxHelper::class);
        $tax->method('getConfig')->willReturn($config);
        $viewModel = $this->create($tax);

        self::assertSame('both', $viewModel->getCartSubtotalDisplay());
        self::assertSame('incl', $viewModel->getCartSubtotalDisplay());
        self::assertSame('excl', $viewModel->getCartSubtotalDisplay());
    }

    public function testStoreCodeComesFromTheCurrentStore(): void
    {
        $store = $this->createMock(StoreInterface::class);
        $store->method('getCode')->willReturn('second');
        $stores = $this->createMock(StoreManagerInterface::class);
        $stores->method('getStore')->willReturn($store);

        self::assertSame('second', $this->create(stores: $stores)->getStoreCode());
    }

    public function testCancelOrderIdIsEncodedWhenTheResolverDecodesIt(): void
    {
        $resolver = new class (null) {
            public function __construct(public readonly ?Uid $idEncoder)
            {
            }
        };

        self::assertTrue($this->create(resolver: $resolver::class)->isCancelOrderIdEncoded());
    }

    public function testCancelOrderIdIsPlainWhenTheResolverTakesTheEntityId(): void
    {
        $resolver = new class (null) {
            public function __construct(public readonly ?Json $serializer)
            {
            }
        };

        self::assertFalse($this->create(resolver: $resolver::class)->isCancelOrderIdEncoded());
    }

    public function testCancelOrderIdIsEncodedWithoutTheResolver(): void
    {
        self::assertTrue($this->create(resolver: 'Vendor\\Missing')->isCancelOrderIdEncoded());
    }

    private function create(
        ?TaxHelper $tax = null,
        ?PriceCurrencyInterface $currency = null,
        ?Compare $compare = null,
        ?DirectoryHelper $directory = null,
        ?CheckoutSession $session = null,
        ?QuoteIdToMaskedQuoteIdInterface $masked = null,
        ?StoreManagerInterface $stores = null,
        ?string $resolver = null
    ): Storefront {
        $optional = $resolver === null ? [] : [$resolver];

        return new Storefront(
            $tax ?? $this->createMock(TaxHelper::class),
            $currency ?? $this->createMock(PriceCurrencyInterface::class),
            $compare ?? $this->createMock(Compare::class),
            new Json(),
            $directory ?? $this->createMock(DirectoryHelper::class),
            $session ?? $this->createMock(CheckoutSession::class),
            $masked ?? $this->createMock(QuoteIdToMaskedQuoteIdInterface::class),
            $stores ?? $this->createMock(StoreManagerInterface::class),
            ...$optional
        );
    }
}
