<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Plugin;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Plugin\RemoveBodyBindings;
use Magento\Framework\App\Response\Http as HttpResponse;
use Magento\Framework\View\Result\Page;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class RemoveBodyBindingsTest extends TestCase
{
    private const INIT = ' data-mage-init=\'{"loader": {"icon": "a>b.gif"}}\'';

    public function testBodyInitializerIsRemoved(): void
    {
        $head = '<head><script>var a = \'<body data-mage-init="keep">\';</script></head>';
        $html = $head . "\n<body data-container=\"body\"\n     " . self::INIT . ' class="page">'
            . '<div data-mage-init="{}"></div></body>';

        self::assertSame(
            $head . "\n<body data-container=\"body\" class=\"page\"><div data-mage-init=\"{}\"></div></body>",
            $this->filter($html, true)
        );
    }

    /**
     * @dataProvider untouchedResponses
     */
    #[DataProvider('untouchedResponses')]
    public function testOtherResponsesAreByteIdentical(string $html, bool $active): void
    {
        self::assertSame($html, $this->filter($html, $active));
    }

    public static function untouchedResponses(): array
    {
        return [
            'inactive' => ['</head><body' . self::INIT . '>', false],
            'fragment' => ['<div' . self::INIT . '></div>', true],
        ];
    }

    private function filter(string $html, bool $active): string
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn($active);
        $body = $html;
        $response = $this->createMock(HttpResponse::class);
        $response->method('getBody')->willReturnCallback(static function () use (&$body) {
            return $body;
        });
        $response->method('setBody')->willReturnCallback(function (string $value) use (&$body, $response) {
            $body = $value;
            return $response;
        });
        $page = $this->createMock(Page::class);

        self::assertSame($page, (new RemoveBodyBindings($activation))->afterRenderResult($page, $page, $response));

        return $body;
    }
}
