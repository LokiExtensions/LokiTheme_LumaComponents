<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Observer\ReplaceMsrpTemplate;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use Magento\Framework\View\Element\Template;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

class ReplaceMsrpTemplateTest extends TestCase
{
    public function testCoreMsrpTemplateIsReplacedWhenActive(): void
    {
        $block = $this->createBlock('Magento_Msrp::product/price/msrp.phtml');
        $block->expects($this->once())
            ->method('setTemplate')
            ->with('LokiTheme_LumaComponents::catalog/msrp.phtml');

        $this->execute($block, true);
    }

    public function testCoreMsrpTemplateIsKeptWhenInactive(): void
    {
        $block = $this->createBlock('Magento_Msrp::product/price/msrp.phtml');
        $block->expects($this->never())->method('setTemplate');

        $this->execute($block, false);
    }

    public function testCustomTemplatesAreKept(): void
    {
        $block = $this->createBlock('Vendor_Theme::product/price/msrp.phtml');
        $block->expects($this->never())->method('setTemplate');

        $this->execute($block, true);
    }

    /**
     * @return Template&MockObject
     */
    private function createBlock(string $template): Template
    {
        $block = $this->getMockBuilder(Template::class)
            ->disableOriginalConstructor()
            ->onlyMethods(['getTemplate', 'setTemplate'])
            ->getMock();
        $block->method('getTemplate')->willReturn($template);

        return $block;
    }

    private function execute(Template $block, bool $active): void
    {
        $activationConfig = $this->createMock(ActivationConfig::class);
        $activationConfig->method('isActive')->willReturn($active);

        (new ReplaceMsrpTemplate($activationConfig))
            ->execute(new Observer(['event' => new Event(['block' => $block])]));
    }
}
