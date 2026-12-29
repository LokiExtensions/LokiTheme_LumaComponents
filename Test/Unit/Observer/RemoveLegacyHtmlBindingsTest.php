<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Observer\RemoveLegacyHtmlBindings;
use Magento\Framework\DataObject;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use PHPUnit\Framework\TestCase;

class RemoveLegacyHtmlBindingsTest extends TestCase
{
    public function testNeighboringScriptsPreserveTheirExactBytes(): void
    {
        $before = "<SCRIPT data-label='a > b' type = 'text/javascript'>\nwindow.before = 'é';\n</SCRIPT>";
        $after = "<script nonce = 'safe' >\nwindow.after = true;\n</script>";
        $html = $before . '<script>require(["legacy"]);</script>' . $after;

        self::assertSame($before . $after, $this->filter($html));
    }

    public function testUnchangedMarkupAndRequireDocumentationRemainByteIdentical(): void
    {
        $html = "<DIV class='keep'>  content </DIV>\n<script>window.text = 'require(\"documentation\")';</script>";

        self::assertSame($html, $this->filter($html));
    }

    public function testAllLegacyNodesAreRemovedWithoutAddingDocumentWrappers(): void
    {
        $html = '<script type="TEXT/X-MAGENTO-INIT">{}</script>'
            . '<span data-bind="text: value">A</span><!-- ko if: value -->'
            . '<script>require.config({});</script><!-- /ko --><b>B</b>';

        self::assertSame('<span>A</span><b>B</b>', $this->filter($html));
    }

    public function testExternalScriptsRemainUntouched(): void
    {
        $html = '<script src="/static/safe.js">require("ignored");</script>';

        self::assertSame($html, $this->filter($html));
    }

    public function testMissingTransportHtmlIsPreserved(): void
    {
        self::assertSame(null, $this->filter(null));
    }

    public function testLibxmlErrorModeIsRestored(): void
    {
        $previous = libxml_use_internal_errors(false);
        try {
            $this->filter('<unknown data-bind="text: value">value</unknown>');
            self::assertFalse(libxml_use_internal_errors());
            self::assertSame([], libxml_get_errors());
        } finally {
            libxml_use_internal_errors($previous);
        }
    }

    public function testInactiveStorefrontPreservesEveryByte(): void
    {
        $html = "<div data-bind='text: label'>native</div><script>require(['native']);</script>\n";
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(false);
        $transport = new DataObject(['html' => $html]);

        (new RemoveLegacyHtmlBindings($activation))->execute(
            new Observer(['event' => new Event(['transport' => $transport])])
        );

        self::assertSame($html, $transport->getHtml());
    }

    public function testAttributeRemovalPreservesUnicodeAndScriptContents(): void
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(true);
        $html = '<div data-bind="text: label" data-mage-init=\'{"test": {}}\'>東京 café</div>'
            . '<script>window.label = \'data-bind="keep"\';</script>';
        $transport = new DataObject(['html' => $html]);

        (new RemoveLegacyHtmlBindings($activation))->execute(
            new Observer(['event' => new Event(['transport' => $transport])])
        );

        self::assertStringContainsString('<div>東京 café</div>', $transport->getHtml());
        self::assertStringContainsString(
            '<script>window.label = \'data-bind="keep"\';</script>',
            $transport->getHtml()
        );
    }

    public function testNonJavascriptScriptTypesAreNotRemoved(): void
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(true);
        $html = '<script type="text/plain">require("this is documentation");</script>';
        $transport = new DataObject(['html' => $html]);

        (new RemoveLegacyHtmlBindings($activation))->execute(
            new Observer(['event' => new Event(['transport' => $transport])])
        );

        self::assertSame($html, $transport->getHtml());
    }

    public function testUnrelatedScriptIsNeverConsumedByRequireCleanup(): void
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(true);
        $html = '<script>window.kept = true;</script><p>Keep this</p>'
            . '<script>require(["legacy"], function () {});</script>';
        $transport = new DataObject(['html' => $html]);
        $observer = new Observer(['event' => new Event(['transport' => $transport])]);
        $subject = new RemoveLegacyHtmlBindings($activation);
        $subject->execute($observer);

        self::assertStringContainsString('<script>window.kept = true;</script>', $transport->getHtml());
        self::assertStringContainsString('<p>Keep this</p>', $transport->getHtml());
        self::assertStringNotContainsString('require(', $transport->getHtml());
    }

    private function filter(?string $html): ?string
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
