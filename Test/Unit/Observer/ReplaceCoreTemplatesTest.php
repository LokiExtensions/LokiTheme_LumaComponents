<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Observer\ReplaceCoreTemplates;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use Magento\Framework\View\Element\Template;
use Magento\GiftMessage\Block\Message\Inline;
use Magento\Store\Api\Data\StoreInterface;
use Magento\Store\Model\StoreManagerInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

class ReplaceCoreTemplatesTest extends TestCase
{
    /**
     * @dataProvider replacements
     */
    #[DataProvider('replacements')]
    public function testCoreTemplatesAreReplacedWhenActive(string $template, string $replacement): void
    {
        $block = $this->createBlock($template);
        $block->expects($this->once())->method('setTemplate')->with('LokiTheme_LumaComponents::' . $replacement);

        $this->execute($block, true);
    }

    public static function replacements(): array
    {
        return [
            ['Magento_Msrp::product/price/msrp.phtml', 'catalog/msrp.phtml'],
            ['Magento_Swatches::product/listing/renderer.phtml', 'catalog/listing-swatches.phtml'],
            ['Magento_ReCaptchaFrontendUi::recaptcha.phtml', 'recaptcha/widget.phtml'],
            ['Magento_ReCaptchaNewsletter::recaptcha_newsletter.phtml', 'recaptcha/widget.phtml'],
            ['Magento_Customer::widget/dob.phtml', 'customer/dob.phtml'],
            ['product/widget/viewed/grid.phtml', 'catalog/recent.phtml'],
            ['Magento_Catalog::product/widget/compared/sidebar.phtml', 'catalog/recent.phtml'],
        ];
    }

    public function testRecentWidgetsReceiveTheirHistoryTypeAndStore(): void
    {
        $block = $this->createBlock('product/widget/compared/list.phtml');

        $this->execute($block, true);

        $this->assertSame('compared', $block->getData('loki_history'));
        $this->assertInstanceOf(StoreInterface::class, $block->getData('loki_store'));
    }

    public function testCoreTemplatesAreKeptWhenInactive(): void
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
     * @dataProvider giftMessageCheckoutTypes
     */
    #[DataProvider('giftMessageCheckoutTypes')]
    public function testOnlyTheMultishippingGiftMessageFormIsReplaced(string $checkoutType, int $replaced): void
    {
        $block = $this->getMockBuilder(Inline::class)
            ->disableOriginalConstructor()
            ->onlyMethods(['getTemplate', 'setTemplate', 'getCheckoutType'])
            ->getMock();
        $block->method('getTemplate')->willReturn('Magento_GiftMessage::inline.phtml');
        $block->method('getCheckoutType')->willReturn($checkoutType);
        $block->expects($this->exactly($replaced))->method('setTemplate')
            ->with('LokiTheme_LumaComponents::multishipping/gift-message.phtml');

        $this->execute($block, true);
    }

    public static function giftMessageCheckoutTypes(): array
    {
        return [
            ['multishipping_address', 1],
            ['onepage_checkout', 0],
        ];
    }

    /**
     * @dataProvider payPalShortcuts
     */
    #[DataProvider('payPalShortcuts')]
    public function testPayPalShortcutTemplatesAreReplaced(string $module, string $template, int $replaced): void
    {
        $block = $this->getMockBuilder(Template::class)
            ->disableOriginalConstructor()
            ->onlyMethods(['getTemplate', 'setTemplate', 'getModuleName'])
            ->getMock();
        $block->method('getTemplate')->willReturn($template);
        $block->method('getModuleName')->willReturn($module);
        $block->expects($this->exactly($replaced))->method('setTemplate')
            ->with('LokiTheme_LumaComponents::paypal/shortcut.phtml');

        $this->execute($block, true);
    }

    public static function payPalShortcuts(): array
    {
        return [
            ['Magento_Paypal', 'express/shortcut.phtml', 1],
            ['Magento_Paypal', 'express/shortcut_button.phtml', 1],
            ['Magento_Paypal', 'Magento_Paypal::express/in-context/shortcut/button.phtml', 1],
            ['Vendor_Module', 'express/shortcut.phtml', 0],
            ['Magento_Paypal', 'Vendor_Theme::express/shortcut.phtml', 0],
        ];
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
        $storeManager = $this->createMock(StoreManagerInterface::class);
        $storeManager->method('getStore')->willReturn($this->createMock(StoreInterface::class));

        (new ReplaceCoreTemplates($activationConfig, $storeManager))
            ->execute(new Observer(['event' => new Event(['block' => $block])]));
    }
}
