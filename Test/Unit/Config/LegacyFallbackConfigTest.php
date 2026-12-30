<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Config;

use LokiTheme\LumaComponents\Config\BraintreeConfig;
use LokiTheme\LumaComponents\Config\LegacyFallbackConfig;
use LokiTheme\LumaComponents\Config\MultishippingPaymentConfig;
use Magento\Framework\App\Request\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class LegacyFallbackConfigTest extends TestCase
{
    public static function routes(): array
    {
        return [
            ['paypal_payflowexpress_review', true],
            ['paypal_payflowexpress_updateshippingmethods', true],
            ['paypal_payflow_form', true],
            ['paypal_payflow_returnurl', true],
            ['paypal_payflowadvanced_form', true],
            ['paypal_hostedpro_redirect', true],
            ['paypal_transparent_response', true],
            ['braintree_paypal_review', true],
            ['braintree_googlepay_review', true],
            ['paypal_express_review', false],
            ['paypal_billing_agreement_view', false],
            ['catalog_product_view', false],
            ['multishipping_checkout_overview', false],
        ];
    }

    /**
     * @dataProvider routes
     */
    #[DataProvider('routes')]
    public function testRoutesThatKeepLegacyScripts(string $action, bool $expected): void
    {
        self::assertSame($expected, $this->createSubject($action)->appliesToRequest());
    }

    public function testStoredCardsKeepLegacyScriptsOnlyWithBraintree(): void
    {
        self::assertTrue($this->createSubject('vault_cards_listaction', true)->appliesToRequest());
        self::assertFalse($this->createSubject('vault_cards_listaction')->appliesToRequest());
    }

    public function testMultishippingBillingKeepsLegacyScriptsOnlyForScriptedMethods(): void
    {
        $action = 'multishipping_checkout_billing';

        self::assertTrue($this->createSubject($action, false, true)->appliesToRequest());
        self::assertFalse($this->createSubject($action)->appliesToRequest());
    }

    public function testBraintreeWalletsKeepTheWholeStoreOnLegacyScripts(): void
    {
        $braintree = $this->createMock(BraintreeConfig::class);
        $braintree->method('hasStorefrontWallet')->willReturn(true);
        $subject = new LegacyFallbackConfig(
            $this->createMock(Http::class),
            $braintree,
            $this->createMock(MultishippingPaymentConfig::class)
        );

        self::assertTrue($subject->appliesToStore());
        self::assertFalse($this->createSubject('cms_index_index')->appliesToStore());
    }

    public function testTheDecisionFollowsTheRouteAndTheMethodsAreCheckedOnce(): void
    {
        $action = 'multishipping_checkout_billing';
        $request = $this->createMock(Http::class);
        $request->method('getFullActionName')->willReturnCallback(static function () use (&$action): string {
            return $action;
        });
        $multishipping = $this->createMock(MultishippingPaymentConfig::class);
        $multishipping->expects(self::once())->method('requiresLegacyForms')->willReturn(true);
        $subject = new LegacyFallbackConfig($request, $this->createMock(BraintreeConfig::class), $multishipping);

        self::assertTrue($subject->appliesToRequest());
        self::assertTrue($subject->appliesToRequest());
        $action = 'cms_index_index';
        self::assertFalse($subject->appliesToRequest());
    }

    private function createSubject(
        string $action,
        bool $braintree = false,
        bool $scripted = false
    ): LegacyFallbackConfig {
        $request = $this->createMock(Http::class);
        $request->method('getFullActionName')->willReturn($action);
        $braintreeConfig = $this->createMock(BraintreeConfig::class);
        $braintreeConfig->method('isInstalled')->willReturn($braintree);
        $multishipping = $this->createMock(MultishippingPaymentConfig::class);
        $multishipping->method('requiresLegacyForms')->willReturn($scripted);

        return new LegacyFallbackConfig($request, $braintreeConfig, $multishipping);
    }
}
