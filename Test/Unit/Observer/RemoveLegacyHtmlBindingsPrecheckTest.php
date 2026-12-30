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

class RemoveLegacyHtmlBindingsPrecheckTest extends TestCase
{
    /**
     * @dataProvider unmarkedMarkup
     */
    #[DataProvider('unmarkedMarkup')]
    public function testMarkupWithoutLegacyMarkersIsNotTokenized(string $html): void
    {
        self::assertSame(0, $this->countWrites($html));
    }

    public static function unmarkedMarkup(): array
    {
        return [
            'required attribute' => ['<input class="required required-entry" required aria-required="true">'],
            'undefined' => ['<script>if (a === undefined) {}</script>'],
            'words' => ['<p>Fields are required (all). Please define your address.</p>'],
            'identifiers' => ['<script>required(1); isDefined(a); require_once(b);</script>'],
            'cleaned child in parent' => ['<div><span class="required">child</span></div>'],
            'attribute names in text' => ['<p>data-bind and data-mage-init</p>'],
        ];
    }

    /**
     * @dataProvider markedMarkup
     */
    #[DataProvider('markedMarkup')]
    public function testMarkupWithALegacyMarkerIsTokenized(string $html): void
    {
        self::assertSame(1, $this->countWrites($html));
    }

    public static function markedMarkup(): array
    {
        return [
            'data-bind' => ['<b data-bind = "x">a</b>'],
            'data-mage-init' => ["<b DATA-MAGE-INIT='{}'>a</b>"],
            'encoded init type' => ['<script type="text&#x2F;x-magento-init">{}</script>'],
            'knockout comment' => ['<!--ko if: a--><!--/ko-->'],
            'require' => ['<script>require (["a"]);</script>'],
            'requirejs config' => ['<script>requirejs.config({});</script>'],
            'require config' => ['<script>require.config({});</script>'],
            'define' => ['<script>define([], {});</script>'],
        ];
    }

    private function countWrites(string $html): int
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(true);
        $transport = new class (['html' => $html]) extends DataObject {
            public int $writes = 0;

            public function setData($key, $value = null)
            {
                $this->writes++;

                return parent::setData($key, $value);
            }
        };
        (new RemoveLegacyHtmlBindings($activation))->execute(
            new Observer(['event' => new Event(['transport' => $transport])])
        );

        return $transport->writes;
    }
}
