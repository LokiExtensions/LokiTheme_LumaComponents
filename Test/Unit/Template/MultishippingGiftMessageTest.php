<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Template;

use Magento\Framework\Escaper;
use Magento\GiftMessage\Block\Message\Inline;
use PHPUnit\Framework\TestCase;

class MultishippingGiftMessageTest extends TestCase
{
    public function testFieldsAreReachableWithoutScriptOrSubmitButtons(): void
    {
        $html = $this->render('');

        foreach (['from', 'to', 'message'] as $field) {
            $this->assertStringContainsString('name="giftmessage[quote_address][3][' . $field . ']"', $html);
            $this->assertStringContainsString('name="giftmessage[quote_address_item][7][' . $field . ']"', $html);
        }

        $this->assertMatchesRegularExpression(
            '/name="giftmessage\\[quote_address_item\\]\\[7\\]\\[address\\]"\\s+value="3"/',
            $html
        );
        $this->assertSame(2, substr_count($html, '<details'));
        $this->assertDoesNotMatchRegularExpression(
            '/<button|<script|data-mage-init|x-magento-init|class="[^"]*hidden/',
            $html
        );
        $this->assertStringNotContainsString('<details open', $html);
    }

    public function testSavedMessagesAreShownExpanded(): void
    {
        $html = $this->render('Happy birthday');

        $this->assertSame(2, substr_count($html, '<details open'));
        $this->assertSame(2, substr_count($html, '>Happy birthday</textarea>'));
    }

    public function testDisclosureHeadingsLookClickableInMultishippingOnly(): void
    {
        $css = (string)file_get_contents(dirname(__DIR__, 3) . '/view/frontend/web/css/catalog.css');

        $this->assertMatchesRegularExpression(
            '/\\.multicheckout summary \\{\\s+display: list-item;\\s+cursor: pointer;/',
            $css
        );
    }

    private function render(string $text): string
    {
        $message = new class ($text) {
            public function __construct(private readonly string $text)
            {
            }

            public function getSender(): string
            {
                return '';
            }

            public function getRecipient(): string
            {
                return '';
            }

            public function getMessage(): string
            {
                return $this->text;
            }
        };
        $entity = new class {
            public function getId(): int
            {
                return 3;
            }
        };
        $item = new class {
            public function getId(): int
            {
                return 7;
            }

            public function getProduct(): object
            {
                return new class {
                    public function getName(): string
                    {
                        return 'Shield';
                    }
                };
            }
        };

        $block = $this->createMock(Inline::class);
        $block->method('getEntity')->willReturn($entity);
        $block->method('getItems')->willReturn([$item]);
        $block->method('getMessage')->willReturn($message);
        $block->method('isMessagesAvailable')->willReturn(true);
        $block->method('isItemMessagesAvailable')->willReturn(true);
        $block->method('getDefaultFrom')->willReturn('Sender');
        $block->method('getDefaultTo')->willReturn('Recipient');
        $escaper = $this->createMock(Escaper::class);
        $escaper->method('escapeHtml')->willReturnCallback(static fn ($value) => htmlspecialchars((string)$value));
        $escaper->method('escapeHtmlAttr')->willReturnCallback(static fn ($value) => htmlspecialchars((string)$value));

        ob_start();
        include dirname(__DIR__, 3) . '/view/frontend/templates/multishipping/gift-message.phtml';

        return (string)ob_get_clean();
    }
}
