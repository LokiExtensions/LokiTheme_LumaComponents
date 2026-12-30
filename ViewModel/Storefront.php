<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\ViewModel;

use Magento\Catalog\Helper\Product\Compare;
use Magento\Checkout\Model\Session as CheckoutSession;
use Magento\Directory\Helper\Data as DirectoryHelper;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Framework\GraphQl\Query\Uid;
use Magento\Framework\Pricing\PriceCurrencyInterface;
use Magento\Framework\Serialize\Serializer\Json;
use Magento\Framework\View\Element\Block\ArgumentInterface;
use Magento\OrderCancellationGraphQl\Model\Resolver\CancelOrder;
use Magento\Quote\Model\Quote\Address;
use Magento\Quote\Model\QuoteIdToMaskedQuoteIdInterface;
use Magento\Store\Model\StoreManagerInterface;
use Magento\Tax\Helper\Data as TaxHelper;
use ReflectionClass;
use ReflectionNamedType;

class Storefront implements ArgumentInterface
{
    public function __construct(
        private readonly TaxHelper $taxHelper,
        private readonly PriceCurrencyInterface $priceCurrency,
        private readonly Compare $compareHelper,
        private readonly Json $serializer,
        private readonly DirectoryHelper $directoryHelper,
        private readonly CheckoutSession $checkoutSession,
        private readonly QuoteIdToMaskedQuoteIdInterface $maskedQuoteId,
        private readonly StoreManagerInterface $storeManager,
        private readonly string $cancelOrderResolver = CancelOrder::class
    ) {
    }

    public function getShippingPrice(float $price, Address $address): string
    {
        $price = $this->taxHelper->getShippingPrice(
            $price,
            $this->taxHelper->displayShippingPriceIncludingTax(),
            $address // @phpstan-ignore argument.type (core passes quote addresses despite its docblock)
        );

        return (string)$this->priceCurrency->convertAndFormat($price, false);
    }

    public function getCompareClearPostData(): string
    {
        return (string)$this->compareHelper->getPostDataClearList();
    }

    public function getStoreCode(): string
    {
        return (string)$this->storeManager->getStore()->getCode();
    }

    /**
     * Magento 2.4.7 expects the plain entity ID in the cancelOrder mutation, later versions decode it
     */
    public function isCancelOrderIdEncoded(): bool
    {
        if (!class_exists($this->cancelOrderResolver)) {
            return true;
        }

        $constructor = (new ReflectionClass($this->cancelOrderResolver))->getConstructor();
        foreach ($constructor?->getParameters() ?? [] as $parameter) {
            $type = $parameter->getType();
            if ($type instanceof ReflectionNamedType && $type->getName() === Uid::class) {
                return true;
            }
        }

        return false;
    }

    public function getCartSubtotalDisplay(): string
    {
        $config = $this->taxHelper->getConfig();
        if ($config->displayCartSubtotalBoth()) {
            return 'both';
        }

        return $config->displayCartSubtotalInclTax() ? 'incl' : 'excl';
    }

    public function getRegionJson(): string
    {
        return (string)$this->directoryHelper->getRegionJson();
    }

    public function getGuestCartId(): string
    {
        $quoteId = (int)$this->checkoutSession->getQuoteId();
        if ($quoteId === 0) {
            return '';
        }

        try {
            return $this->maskedQuoteId->execute($quoteId);
        } catch (NoSuchEntityException) {
            return '';
        }
    }

    public function decode(string $json): array
    {
        $data = $this->serializer->unserialize($json);

        return is_array($data) ? $data : [];
    }
}
