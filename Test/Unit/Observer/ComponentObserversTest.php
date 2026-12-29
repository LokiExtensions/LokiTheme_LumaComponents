<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Observer\AddAlpineComponents;
use Magento\Framework\App\State;
use Magento\Framework\DataObject;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use Magento\Framework\View\Element\AbstractBlock;
use PHPUnit\Framework\TestCase;

class ComponentObserversTest extends TestCase
{
    public function testInactiveContractPreventsTheComponentModifier(): void
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isActive')->willReturn(false);
        $state = $this->createMock(State::class);
        $state->expects(self::never())->method('getMode');
        $block = $this->createMock(AbstractBlock::class);
        $block->method('getNameInLayout')->willReturn('title');
        $transport = new DataObject(['html' => '<div></div>']);
        $observer = new Observer(['event' => new Event(['block' => $block, 'transport' => $transport])]);

        (new AddAlpineComponents($activation, $state, ['title' => 'Title']))->execute($observer);

        self::assertSame('<div></div>', $transport->getHtml());
    }

    public function testUnconfiguredBlockSkipsTheActivationCheck(): void
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->expects(self::never())->method('isActive');
        $block = $this->createMock(AbstractBlock::class);
        $block->method('getNameInLayout')->willReturn('other');
        $observer = new Observer(['event' => new Event(['block' => $block])]);
        $subject = new AddAlpineComponents($activation, $this->createMock(State::class), ['title' => 'Title']);

        $subject->execute($observer);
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

        self::assertStringContainsString('x-data="LumaNewsletter"', $transport->getHtml());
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
            "\n<h1 x-data=\"Title\" id=\"title\" class=\"a\"><b></b></h1>\n",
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

        return $transport;
    }
}
