<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Plugin;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Plugin\ExcludeStateChangingLinksFromPrefetch;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ExcludeStateChangingLinksFromPrefetchTest extends TestCase
{
    private const RULES = ['prefetch' => [['source' => 'document', 'where' => ['and' => [['href_matches' => '/*']]]]]];

    /**
     * @dataProvider stateChangingLinks
     */
    #[DataProvider('stateChangingLinks')]
    public function testLinksThatChangeStateAreExcluded(string $href): void
    {
        $this->assertTrue($this->isExcluded($href), $href);
    }

    public static function stateChangingLinks(): array
    {
        return array_map(static fn (string $path): array => ['https://shop.test/' . $path], [
            'multishipping/checkout_address/setShipping/id/1/',
            'multishipping/checkout_address/setBilling/id/1/',
            'nl/multishipping/checkout_address/shippingSaved/id/1/',
            'persistent/index/unsetCookie/',
            'paypal/express/start/button/1/',
            'paypal/payflowexpress/cancel/',
            'paypal/billing_agreement/cancel/agreement/1/',
            'directory/currency/switch/currency/EUR/',
            'gear/bags.html?___store=german&___from_store=default',
        ]);
    }

    /**
     * @dataProvider harmlessLinks
     */
    #[DataProvider('harmlessLinks')]
    public function testOrdinaryPagesStayPrefetchable(string $path): void
    {
        $this->assertFalse($this->isExcluded('https://shop.test/' . $path), $path);
    }

    public static function harmlessLinks(): array
    {
        return [['gear/bags.html'], ['mjolnir.html?color=1'], ['contact/'], ['catalog/product_compare/']];
    }

    public function testRulesAreUntouchedWhileTheReplacementIsInactive(): void
    {
        $this->assertSame(self::RULES, $this->rules(false));
    }

    public function testThePluginIsRegisteredForTheStorefrontPrefetcher(): void
    {
        $di = simplexml_load_file(dirname(__DIR__, 3) . '/etc/frontend/di.xml');
        $plugins = $di->xpath('//type[@name="MageOS\ThemeOptimization\ViewModel\SpeculationRules"]/plugin');

        $this->assertSame(ExcludeStateChangingLinksFromPrefetch::class, (string)($plugins[0]['type'] ?? ''));
    }

    private function isExcluded(string $href): bool
    {
        foreach ($this->rules(true)['prefetch'][0]['where']['and'] as $rule) {
            foreach ((array)($rule['not']['selector_matches'] ?? []) as $selector) {
                $this->assertSame(1, preg_match('/^\[href\*="([^"]+)" i\]$/', $selector, $match), $selector);
                if (stripos($href, $match[1]) !== false) {
                    return true;
                }
            }
        }

        return false;
    }

    private function rules(bool $active): array
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn($active);

        return (new ExcludeStateChangingLinksFromPrefetch($activation))
            ->afterGetSpeculationRules(new \stdClass(), self::RULES);
    }
}
