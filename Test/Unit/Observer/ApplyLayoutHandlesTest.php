<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Observer\ApplyLayoutHandles;
use Magento\Framework\Event\Observer;
use Magento\Framework\View\LayoutInterface;
use Magento\Framework\View\Layout\ProcessorInterface;
use PHPUnit\Framework\TestCase;

class ApplyLayoutHandlesTest extends TestCase
{
    public function testActiveContractDoesNotPrefixAlreadyTransformedHandles(): void
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(true);
        $update = $this->createMock(ProcessorInterface::class);
        $update->method('getHandles')->willReturn(['default', 'loki_theme_default']);
        $added = [];
        $update->method('addHandle')->willReturnCallback(function (string $handle) use (&$added, $update) {
            $added[] = $handle;
            return $update;
        });
        $layout = $this->createMock(LayoutInterface::class);
        $layout->method('getUpdate')->willReturn($update);

        (new ApplyLayoutHandles($activation, $layout))->execute(new Observer());

        self::assertSame(['loki_theme_default', 'loki_theme_remove_legacy_js'], $added);
    }

    public function testIncompleteStorefrontDoesNotRemoveNativeJavascript(): void
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(false);
        $layout = $this->createMock(LayoutInterface::class);
        $layout->expects(self::never())->method('getUpdate');

        (new ApplyLayoutHandles($activation, $layout))->execute(new Observer());
    }
}
