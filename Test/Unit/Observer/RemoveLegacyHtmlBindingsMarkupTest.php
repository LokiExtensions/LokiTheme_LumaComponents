<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Observer\RemoveLegacyHtmlBindings;
use Magento\Framework\DataObject;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class RemoveLegacyHtmlBindingsMarkupTest extends TestCase
{
    /**
     * @dataProvider partialFragments
     */
    #[DataProvider('partialFragments')]
    public function testPartialFragmentsKeepTheirStructure(string $html, string $expected): void
    {
        self::assertSame($expected, $this->filter($html));
    }

    public static function partialFragments(): array
    {
        return [
            'row' => ['<tr data-bind="x"><td>1</td></tr>', '<tr><td>1</td></tr>'],
            'cells' => ['<td data-bind="x">1</td><td>2</td>', '<td>1</td><td>2</td>'],
            'items' => ["<li data-mage-init='{\"a\":{}}'>A</li>\n<li>B</li>\n", "<li>A</li>\n<li>B</li>\n"],
            'options' => ['<option data-bind=x value=1>A</option><option>B', '<option value=1>A</option><option>B'],
            'uppercase' => ['<div DATA-BIND="x" Data-Mage-Init="{}">a</div>', '<div>a</div>'],
            'closing only' => ['</div></ul data-bind="x">', '</div></ul data-bind="x">'],
            'self closing' => ['<input data-bind="value: q"/><br />', '<input/><br />'],
        ];
    }

    /**
     * @dataProvider preservedMarkup
     */
    #[DataProvider('preservedMarkup')]
    public function testUnrelatedMarkupIsByteIdentical(string $html): void
    {
        self::assertSame($html, $this->filter($html));
    }

    public static function preservedMarkup(): array
    {
        return [
            'template script' => ['<script type="text/x-magento-template" id="t"><li data-bind="x">&lt;</li></script>'],
            'template with require' => ['<script type="text/template">require(["a"])</script>'],
            'json' => ['<script type="application/ld+json">{"data-bind":"data-mage-init"}</script>'],
            'value mentioning attribute' => ['<div title="use data-bind=\'x\' or data-mage-init">a</div>'],
            'prefixed attribute' => ['<div x-data-bind="a" data-binder="b" data-mage-init-x="c">a</div>'],
            'custom element' => ['<title-bar>a</title-bar><p title="data-bind">b</p>'],
            'alpine shorthand' => ['<DIV @click="open = !open" :class="{ \'a\': b > 1 }">&nbsp;&eacute; 東京</DIV>'],
            'document' => ["<!doctype html>\n<html lang=\"nl\"><head></head><body>define(</body></html>"],
            'comment quoting knockout' => ['<!-- remove the <!-- ko --> block later, data-bind -->'],
            'comment' => ['<!-- <div data-bind="x"><script>require([])</script> --><!-- kosher -->'],
            'textarea' => [
                '<textarea><div data-bind="x"></textarea><style>a::after{content:"<b data-bind=1>"}</style>',
            ],
            'deferred require' => ['<script>document.addEventListener("x", () => window.require(["a"]));</script>'],
        ];
    }

    public function testEntitiesAndNonAsciiSurviveAttributeRemoval(): void
    {
        $html = '<p data-bind="text: a" title="&amp;&quot;é">Ünï &lt;b&gt; 東京 &nbsp;</p>';

        self::assertSame('<p title="&amp;&quot;é">Ünï &lt;b&gt; 東京 &nbsp;</p>', $this->filter($html));
    }

    public function testOnlyTheOpeningTagOfAKeptScriptIsCleaned(): void
    {
        $html = '<script data-mage-init="{}">window.a = "<i data-bind=1>";</script>';

        self::assertSame('<script>window.a = "<i data-bind=1>";</script>', $this->filter($html));
    }

    /**
     * @dataProvider legacyScripts
     */
    #[DataProvider('legacyScripts')]
    public function testLegacyScriptsAreRemoved(string $script): void
    {
        self::assertSame('<b>a</b><b>b</b>', $this->filter('<b>a</b>' . $script . '<b>b</b>'));
    }

    public static function legacyScripts(): array
    {
        return [
            'require' => ["<script>\n    require(['jquery'], function (\$) {});\n</script>"],
            'requirejs config' => ['<script type="text/javascript">requirejs.config({});</script>'],
            'uppercase tag' => ['<SCRIPT TYPE="text/javascript">require([]);</SCRIPT>'],
            'define' => ['<script type="application/javascript">define([], {});</script>'],
            'leading comments' => ["<script>\n// a\n/* b\n */\n require([]);</script>"],
            'init json' => ["<script data-a='>' type='text/x-magento-init'>{\"*\": {}}</script >"],
        ];
    }

    public function testNestedBlockOutputIsStableWhenParentIsFiltered(): void
    {
        $child = $this->filter('<span data-bind="x">child</span><script>require([]);</script>');
        $parent = $this->filter('<div data-mage-init=\'{}\'>' . $child . "\n</div>");

        self::assertSame("<div><span>child</span>\n</div>", $parent);
    }

    public function testMarkupThatCannotBeProcessedIsReturnedUnchanged(): void
    {
        $limit = ini_set('pcre.backtrack_limit', '1');
        $jit = ini_set('pcre.jit', '0');
        try {
            $html = '<div data-bind="x">' . str_repeat('a', 100) . '</div><!-- ' . str_repeat('b', 100) . ' -->';
            self::assertSame($html, $this->filter($html));
        } finally {
            ini_set('pcre.backtrack_limit', (string)$limit);
            ini_set('pcre.jit', (string)$jit);
        }
    }

    private function filter(string $html): string
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(true);
        $transport = new DataObject(['html' => $html]);
        (new RemoveLegacyHtmlBindings($activation))->execute(
            new Observer(['event' => new Event(['transport' => $transport])])
        );

        return $transport->getHtml();
    }
}
