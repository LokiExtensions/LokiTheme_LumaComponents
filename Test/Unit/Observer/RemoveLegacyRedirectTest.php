<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Observer\RemoveLegacyHtmlBindings;
use Magento\Framework\DataObject;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use PHPUnit\Framework\TestCase;

class RemoveLegacyRedirectTest extends TestCase
{
    public function testRedirectTargetsAreKeptForTheReplacementScript(): void
    {
        $value = '\'{"redirectUrl":{"url":"https://shop.example/a.html?options=cart&amp;x=1"}}\'';

        $this->assertSame(
            '<button type="button" data-loki-redirect=' . $value . '>Add</button>',
            $this->filter('<button type="button" data-mage-init=' . $value . '>Add</button>')
        );
    }

    private function filter(string $html): string
    {
        $activationConfig = $this->createMock(ActivationConfig::class);
        $activationConfig->method('isActive')->willReturn(true);
        $transport = new DataObject(['html' => $html]);
        (new RemoveLegacyHtmlBindings($activationConfig))
            ->execute(new Observer(['event' => new Event(['transport' => $transport])]));

        return (string)$transport->getData('html');
    }
}
