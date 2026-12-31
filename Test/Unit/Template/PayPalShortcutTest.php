<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Template;

use Magento\Framework\Escaper;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class PayPalShortcutTest extends TestCase
{
    private const START = 'https://shop.test/paypal/express/start/button/1/';

    /**
     * @dataProvider variants
     */
    #[DataProvider('variants')]
    public function testCartShortcutsLinkToTheStartUrl(string $variant, string $url, string $label): void
    {
        $html = $this->render(['checkout_url' => $url, 'image_url' => 'https://img.test/b.png'], $variant);

        $this->assertStringContainsString('href="' . $url . '"', $html);
        $this->assertStringContainsString('alt="' . $label . '"', $html);
        $this->assertDoesNotMatchRegularExpression('/<script|data-mage-init|<button|<input/', $html);
    }

    public static function variants(): array
    {
        return [
            'express' => ['', self::START, 'Checkout with PayPal'],
            'payflow' => ['', 'https://shop.test/paypal/payflowexpress/start/button/1/', 'Checkout with PayPal'],
            'credit' => ['Bml', 'https://shop.test/paypal/bml/start/button/1/', 'Checkout with PayPal Credit'],
        ];
    }

    public function testProductShortcutSubmitsTheAddToCartFormWithTheReturnUrl(): void
    {
        $html = $this->render(['checkout_url' => self::START, 'is_in_catalog_product' => true]);

        $this->assertMatchesRegularExpression(
            '~<button type="submit"[^>]*name="return_url"[^>]*value="' . preg_quote(self::START, '~') . '"~',
            $html
        );
        $this->assertStringNotContainsString('<a ', $html);
        $this->assertStringContainsString('>Checkout with PayPal</span>', $html);
    }

    public function testInContextShortcutsUseTheExpressStartUrl(): void
    {
        $html = $this->render([]);

        $this->assertStringContainsString('href="' . self::START . '"', $html);
        $this->assertStringContainsString('>Checkout with PayPal</span>', $html);
    }

    public function testInContextProductShortcutRespectsProductPageVisibility(): void
    {
        $this->assertSame('', trim($this->render(['is_in_catalog_product' => true], '', false), " \f\n\r\t\v\x00"));
        $this->assertStringContainsString(
            'name="return_url"',
            $this->render(['is_in_catalog_product' => true], '', true)
        );
    }

    private function render(array $data, string $variant = '', ?bool $visibleOnProduct = null): string
    {
        $block = new class ($data, $variant, self::START, $visibleOnProduct) {
            public function __construct(
                private readonly array $data,
                private readonly string $variant,
                private readonly string $startUrl,
                private readonly ?bool $visibleOnProduct
            ) {
            }

            public function getData(string $key): mixed
            {
                return $this->data[$key] ?? null;
            }

            public function getUrl(string $route): string
            {
                return $route === 'paypal/express/start/button/1' ? $this->startUrl : '';
            }

            public function getAlias(): string
            {
                return 'product.info.addtocart.' . ($this->variant === 'Bml' ? 'paypalbml' : 'paypal');
            }

            public function getJsInitParams(): string
            {
                return (string)json_encode(['component' => ['clientConfig' => [
                    'isVisibleOnProductPage' => $this->visibleOnProduct,
                ]]]);
            }
        };
        $escaper = $this->createMock(Escaper::class);
        foreach (['escapeHtml', 'escapeHtmlAttr', 'escapeUrl'] as $method) {
            $escaper->method($method)->willReturnCallback(static fn ($value) => htmlspecialchars((string)$value));
        }

        ob_start();
        include dirname(__DIR__, 3) . '/view/frontend/templates/paypal/shortcut.phtml';

        return (string)ob_get_clean();
    }
}
