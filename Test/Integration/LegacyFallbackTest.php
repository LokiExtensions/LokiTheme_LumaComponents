<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Integration;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Config\LegacyFallbackConfig;
use LokiTheme\LumaComponents\Config\MultishippingPaymentConfig;
use LokiTheme\LumaComponents\Test\Integration\Fixture\ScriptedPaymentMethod;
use Magento\Catalog\Test\Fixture\Product as ProductFixture;
use Magento\Checkout\Model\Session as CheckoutSession;
use Magento\Checkout\Test\Fixture\SetBillingAddress as SetBillingAddressFixture;
use Magento\Framework\View\DesignInterface;
use Magento\Framework\View\Result\PageFactory;
use Magento\Payment\Api\Data\PaymentMethodInterfaceFactory;
use Magento\Payment\Api\PaymentMethodListInterface;
use Magento\Payment\Model\Method\SpecificationInterface;
use Magento\Payment\Model\PaymentMethodList;
use Magento\Quote\Test\Fixture\AddProductToCart as AddProductToCartFixture;
use Magento\Quote\Test\Fixture\GuestCart as GuestCartFixture;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\Config;
use Magento\TestFramework\Fixture\DataFixture;
use Magento\TestFramework\Fixture\DataFixtureStorageManager;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\ObjectManager;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

#[AppArea('frontend')]
class LegacyFallbackTest extends TestCase
{
    protected function setUp(): void
    {
        $this->objectManager()->removeSharedInstance(LegacyFallbackConfig::class);
        $this->objectManager()->removeSharedInstance(CheckoutSession::class);
    }

    public static function legacyRoutes(): array
    {
        return [
            ['payflowexpress', 'review'],
            ['payflow', 'returnurl'],
            ['payflowadvanced', 'form'],
            ['transparent', 'response'],
        ];
    }

    /**
     * @dataProvider legacyRoutes
     */
    #[DataProvider('legacyRoutes')]
    #[Config('LokiTheme_LumaComponents/general/themes', 'Magento/luma', 'store', 'default')]
    public function testLegacyRoutesKeepTheNativeStorefront(string $controller, string $action): void
    {
        $this->route('paypal', $controller, $action);

        self::assertFalse($this->activation()->isActive());
        self::assertTrue($this->activation()->isEnabledForStore());
    }

    #[Config('LokiTheme_LumaComponents/general/themes', 'Magento/luma', 'store', 'default')]
    public function testThePayflowExpressReviewPageKeepsItsTemplateAndScripts(): void
    {
        $this->route('paypal', 'payflowexpress', 'review');
        $page = Bootstrap::getObjectManager()->get(PageFactory::class)->create();
        $page->addHandle(['default', 'paypal_payflowexpress_review']);
        $layout = $page->getLayout();

        $layout->getBlock('require.js');

        self::assertSame([], array_values(array_filter(
            $layout->getUpdate()->getHandles(),
            static fn (string $handle): bool => str_starts_with($handle, 'loki_theme_')
        )));
        $xml = $layout->getUpdate()->asString();
        self::assertStringContainsString('Magento_Paypal::express/review.phtml', $xml);
        self::assertStringNotContainsString('LokiTheme_LumaComponents', $xml);
    }

    #[DataFixture(ProductFixture::class, as: 'product')]
    #[DataFixture(GuestCartFixture::class, as: 'cart')]
    #[DataFixture(AddProductToCartFixture::class, ['cart_id' => '$cart.id$', 'product_id' => '$product.id$'])]
    #[DataFixture(SetBillingAddressFixture::class, ['cart_id' => '$cart.id$'])]
    #[Config('LokiTheme_LumaComponents/general/themes', 'Magento/luma', 'store', 'default')]
    public function testMultishippingBillingIsReplacedForOfflineMethodsOnly(): void
    {
        $this->useCart();
        $this->route('multishipping', 'checkout', 'billing');

        self::assertFalse($this->paymentForms()->requiresLegacyForms());
        self::assertTrue($this->activation()->isActive());
    }

    #[Config('payment/scripted/active', '1', 'store', 'default')]
    #[Config('payment/scripted/model', ScriptedPaymentMethod::class, 'store', 'default')]
    #[DataFixture(ProductFixture::class, as: 'product')]
    #[DataFixture(GuestCartFixture::class, as: 'cart')]
    #[DataFixture(AddProductToCartFixture::class, ['cart_id' => '$cart.id$', 'product_id' => '$product.id$'])]
    #[DataFixture(SetBillingAddressFixture::class, ['cart_id' => '$cart.id$'])]
    #[Config('LokiTheme_LumaComponents/general/themes', 'Magento/luma', 'store', 'default')]
    public function testMultishippingBillingKeepsLegacyScriptsForAScriptedMethod(): void
    {
        $objectManager = $this->objectManager();
        $allowEveryMethod = $this->createStub(SpecificationInterface::class);
        $allowEveryMethod->method('isSatisfiedBy')->willReturn(true);
        $scripted = $objectManager->create(PaymentMethodInterfaceFactory::class)->create([
            'code' => 'scripted',
            'title' => 'Scripted',
            'storeId' => 1,
            'isActive' => true,
        ]);
        $activeMethods = $this->createStub(PaymentMethodListInterface::class);
        $activeMethods->method('getActiveList')->willReturn([$scripted]);
        $objectManager->addSharedInstance($allowEveryMethod, 'multishippingPaymentSpecification');
        $objectManager->addSharedInstance($activeMethods, PaymentMethodList::class);
        $this->useCart();
        $this->route('multishipping', 'checkout', 'billing');

        try {
            self::assertTrue($this->paymentForms()->requiresLegacyForms());
            self::assertFalse($this->activation()->isActive());
        } finally {
            $objectManager->removeSharedInstance(PaymentMethodList::class);
            $objectManager->removeSharedInstance('multishippingPaymentSpecification');
        }
    }

    private function objectManager(): ObjectManager
    {
        $objectManager = Bootstrap::getObjectManager();
        self::assertInstanceOf(ObjectManager::class, $objectManager);

        return $objectManager;
    }

    private function useCart(): void
    {
        $cart = DataFixtureStorageManager::getStorage()->get('cart');
        Bootstrap::getObjectManager()->get(CheckoutSession::class)->setQuoteId($cart->getId());
    }

    private function route(string $route, string $controller, string $action): void
    {
        $objectManager = Bootstrap::getObjectManager();
        $objectManager->get(DesignInterface::class)->setDesignTheme('Magento/luma', 'frontend');
        $request = $objectManager->get(\Magento\Framework\App\Request\Http::class);
        $request->setRouteName($route);
        $request->setControllerName($controller);
        $request->setActionName($action);
    }

    private function activation(): ActivationConfig
    {
        return Bootstrap::getObjectManager()->create(ActivationConfig::class);
    }

    private function paymentForms(): MultishippingPaymentConfig
    {
        return Bootstrap::getObjectManager()->create(MultishippingPaymentConfig::class);
    }
}
