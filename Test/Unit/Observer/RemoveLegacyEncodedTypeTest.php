<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Observer\RemoveLegacyHtmlBindings;
use Magento\Framework\DataObject;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use PHPUnit\Framework\TestCase;

class RemoveLegacyEncodedTypeTest extends TestCase
{
    public function testEntityEncodedJavaScriptTypeIsRecognisedAsLegacy(): void
    {
        $activationConfig = $this->createMock(ActivationConfig::class);
        $activationConfig->method('isActive')->willReturn(true);
        $transport = new DataObject([
            'html' => '<div></div><script type="text&#x2F;javascript" nonce="a&#x3D;">'
                . '    require([\'jquery\']);</script>',
        ]);

        (new RemoveLegacyHtmlBindings($activationConfig))
            ->execute(new Observer(['event' => new Event(['transport' => $transport])]));

        $this->assertSame('<div></div>', $transport->getData('html'));
    }
}
