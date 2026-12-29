<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Observer\AddAlpineComponents;
use LokiTheme\LumaComponents\Observer\AddJsComponents;
use Magento\Framework\App\State;
use Magento\Framework\DataObject;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use Magento\Framework\View\Element\AbstractBlock;
use PHPUnit\Framework\TestCase;

class ComponentObserversTest extends TestCase
{
    public function testInactiveContractPreventsBothComponentModifiers(): void
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(false);
        $state = $this->createMock(State::class);
        $state->expects(self::never())->method('getMode');
        $observer = $this->createMock(Observer::class);
        $observer->expects(self::never())->method('getEvent');

        (new AddAlpineComponents($activation, $state))->execute($observer);
        (new AddJsComponents($activation))->execute($observer);
    }

    public function testActiveContractAddsComponentsOnlyToConfiguredBlock(): void
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(true);
        $state = $this->createMock(State::class);
        $state->method('getMode')->willReturn(State::MODE_DEVELOPER);
        $block = $this->createMock(AbstractBlock::class);
        $block->method('getNameInLayout')->willReturn('form.subscribe');
        $transport = new DataObject(['html' => '<form></form>']);
        $observer = new Observer(['event' => new Event(['block' => $block, 'transport' => $transport])]);
        $definitions = ['other' => 'OtherComponent', 'disabled' => false, 'form.subscribe' => 'LumaNewsletter'];

        (new AddAlpineComponents($activation, $state, $definitions))->execute($observer);
        (new AddJsComponents($activation, $definitions))->execute($observer);

        self::assertStringContainsString('x-data="LumaNewsletter"', $transport->getHtml());
        self::assertStringContainsString('data-js-component="LumaNewsletter"', $transport->getHtml());
        self::assertStringContainsString('id="form-subscribe"', $transport->getHtml());
        self::assertStringContainsString('x-title="form-subscribe"', $transport->getHtml());
        self::assertStringNotContainsString('OtherComponent', $transport->getHtml());
    }

    public function testExistingBlockIdIsNotDuplicated(): void
    {
        $transport = $this->render('title', '<div id="title"></div>');

        self::assertSame(1, substr_count($transport->getHtml(), ' id="title"'));
    }

    public function testUnmatchedBlockOutputIsUntouched(): void
    {
        $transport = $this->render('other', "\n  <div></div>\n");

        self::assertSame("\n  <div></div>\n", $transport->getHtml());
    }

    public function testHeadingTagNamesAndWhitespaceArePreserved(): void
    {
        $transport = $this->render('title', "\n<h1 class=\"a\"><b></b></h1>\n");

        self::assertSame(
            "\n<h1 data-js-component=\"Title\" x-data=\"Title\" id=\"title\" class=\"a\"><b></b></h1>\n",
            $transport->getHtml()
        );
    }

    private function render(string $blockName, string $html): DataObject
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(true);
        $block = $this->createMock(AbstractBlock::class);
        $block->method('getNameInLayout')->willReturn($blockName);
        $transport = new DataObject(['html' => $html]);
        $observer = new Observer(['event' => new Event(['block' => $block, 'transport' => $transport])]);
        $state = $this->createMock(State::class);

        (new AddAlpineComponents($activation, $state, ['title' => 'Title']))->execute($observer);
        (new AddJsComponents($activation, ['title' => 'Title']))->execute($observer);

        return $transport;
    }
}
