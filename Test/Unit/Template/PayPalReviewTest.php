<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Template;

use Magento\Framework\Escaper;
use PHPUnit\Framework\TestCase;

class PayPalReviewTest extends TestCase
{
    public function testShippingAndOrderAreSubmittedByNativeFormsWithAFormKey(): void
    {
        $html = $this->render('paypal/review.phtml', $this->review(['current' => 'flat_flat']));

        $this->assertMatchesRegularExpression('~<form method="post"[^>]*action="https://shop.test/save"~', $html);
        $this->assertMatchesRegularExpression('~<form method="post"[^>]*action="https://shop.test/place"~', $html);
        $this->assertSame(2, substr_count($html, '[formkey]'));
        $this->assertMatchesRegularExpression('~<option value="flat_flat"\s+selected~', $html);
        $this->assertStringContainsString('name="shipping_method"', $html);
        $this->assertMatchesRegularExpression('~<button type="submit"[^>]*id="review-button"\s*>~', $html);
        $this->assertStringContainsString('[details]', $html);
        $this->assertMatchesRegularExpression('~id="order-review-form".*\[agreements\].*</form>~s', $html);
        $this->assertStringContainsString('[paypal.additional.actions]', $html);
        $this->assertStringContainsString('href="https://shop.test/edit"', $html);
        $this->assertDoesNotMatchRegularExpression('/x-magento-init|data-mage-init|<script|type="button"/', $html);
    }

    public function testTheOrderCannotBePlacedWithoutAShippingMethod(): void
    {
        $html = $this->render('paypal/review.phtml', $this->review(['current' => null]));

        $this->assertMatchesRegularExpression('~id="review-button"\s+disabled~', $html);
        $this->assertStringContainsString('Please select a shipping method...', $html);
    }

    public function testVirtualOrdersHaveNoShippingSection(): void
    {
        $html = $this->render('paypal/review.phtml', $this->review(['virtual' => true]));

        $this->assertStringNotContainsString('shipping-method-form', $html);
        $this->assertDoesNotMatchRegularExpression('~id="review-button"\s+disabled~', $html);
    }

    public function testAFixedShippingMethodAndAddressAreOnlyShown(): void
    {
        $html = $this->render('paypal/review.phtml', $this->review(['current' => 'flat_flat', 'editable' => false]));

        $this->assertStringNotContainsString('<select', $html);
        $this->assertStringContainsString('Fixed - 5.00', $html);
        $this->assertStringNotContainsString('action edit shipping-address', $html);
    }

    public function testBillingAgreementsAreCanceledAfterAnExplicitConfirmation(): void
    {
        $block = new class {
            public function __call(string $method, array $arguments): mixed
            {
                return match ($method) {
                    'getCanCancel' => true,
                    'getCancelUrl' => 'https://shop.test/cancel',
                    'getBackUrl' => 'https://shop.test/back',
                    'getRelatedOrders' => [],
                    default => 'B-1',
                };
            }
        };
        $html = $this->render('paypal/billing-agreement.phtml', $block);

        $this->assertMatchesRegularExpression(
            '~<details[^>]*>\s*<summary[^>]*>Cancel</summary>.*href="https://shop.test/cancel".*</details>~s',
            $html
        );
        $this->assertDoesNotMatchRegularExpression('/data-mage-init|<button|<script/', $html);
    }

    private function review(array $options): object
    {
        return new class ($options) {
            public function __construct(private readonly array $options)
            {
            }

            public function __call(string $method, array $arguments): mixed
            {
                $virtual = $this->options['virtual'] ?? false;
                $current = $this->options['current'] ?? null;
                $editable = $this->options['editable'] ?? true;

                return match ($method) {
                    'getShippingAddress' => $virtual ? false : new \stdClass(),
                    'getShippingRateRequired' => !$virtual,
                    'canEditShippingMethod' => $editable,
                    'getCanEditShippingAddress' => $editable,
                    'getCurrentShippingRate' => $current,
                    'getShippingRateGroups' => ['flat' => ['flat_flat']],
                    'renderShippingRateValue' => $arguments[0],
                    'renderShippingRateOption' => 'Fixed - 5.00',
                    'getShippingMethodSubmitUrl' => 'https://shop.test/save',
                    'getPlaceOrderUrl' => 'https://shop.test/place',
                    'getEditUrl' => 'https://shop.test/edit',
                    'getUrl' => 'https://shop.test/cart',
                    'getBlockHtml' => '[formkey]',
                    'getChildHtml' => '[' . $arguments[0] . ']',
                    'getData' => new class {
                        public function getPaypalFundingSource(): null
                        {
                            return null;
                        }
                    },
                    default => 'text',
                };
            }
        };
    }

    private function render(string $template, object $block): string
    {
        $escaper = $this->createMock(Escaper::class);
        foreach (['escapeHtml', 'escapeHtmlAttr', 'escapeUrl'] as $method) {
            $escaper->method($method)->willReturnCallback(static fn ($value) => (string)$value);
        }

        ob_start();
        include dirname(__DIR__, 3) . '/view/frontend/templates/' . $template;

        return (string)ob_get_clean();
    }
}
