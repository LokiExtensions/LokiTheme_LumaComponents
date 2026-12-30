<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Observer\MoveRedirectMessagesToCookie;
use Magento\Framework\App\Response\Http;
use Magento\Framework\Controller\Result\Redirect;
use Magento\Framework\Controller\Result\RedirectFactory;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use Magento\Framework\Message\Collection;
use Magento\Framework\Message\ManagerInterface;
use Magento\Framework\Message\MessageInterface;
use Magento\Framework\Phrase;
use Magento\Framework\Stdlib\Cookie\CookieSizeLimitReachedException;
use Magento\Theme\Controller\Result\MessagePlugin;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

class MoveRedirectMessagesToCookieTest extends TestCase
{
    public static function responses(): array
    {
        return [
            'redirect with messages' => [true, true, 1, 1],
            'redirect without messages' => [true, true, 0, 0],
            'ordinary response' => [true, false, 1, 0],
            'replacement inactive' => [false, true, 1, 0],
        ];
    }

    /**
     * @dataProvider responses
     */
    #[DataProvider('responses')]
    public function testMessagesLeaveTheSessionWithTheRedirect(
        bool $active,
        bool $isRedirect,
        int $messageCount,
        int $moves
    ): void {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isEnabledForStore')->willReturn($active);
        $messages = $this->createMock(Collection::class);
        $messages->method('getCount')->willReturn($messageCount);
        $messageManager = $this->createMock(ManagerInterface::class);
        $messageManager->method('getMessages')->willReturn($messages);
        $redirectFactory = $this->createMock(RedirectFactory::class);
        $redirectFactory->method('create')->willReturn($this->createMock(Redirect::class));
        $messagePlugin = $this->createMock(MessagePlugin::class);
        $messagePlugin->expects($this->exactly($moves))->method('afterRenderResult');
        $response = $this->createMock(Http::class);
        $response->method('isRedirect')->willReturn($isRedirect);

        $logger = $this->createMock(LoggerInterface::class);

        (new MoveRedirectMessagesToCookie($activation, $messageManager, $messagePlugin, $redirectFactory, $logger))
            ->execute(new Observer(['event' => new Event(['response' => $response])]));
    }

    public function testAFailingCookieWriteKeepsTheMessagesAndTheRedirect(): void
    {
        $activation = $this->createMock(ActivationConfig::class);
        $activation->method('isEnabledForStore')->willReturn(true);
        $messages = $this->createMock(Collection::class);
        $messages->method('getCount')->willReturn(1);
        $items = [$this->createMock(MessageInterface::class)];
        $messages->method('getItems')->willReturn($items);
        $messageManager = $this->createMock(ManagerInterface::class);
        $messageManager->method('getMessages')->willReturn($messages);
        $messageManager->expects($this->once())->method('addMessages')->with($items);
        $redirectFactory = $this->createMock(RedirectFactory::class);
        $redirectFactory->method('create')->willReturn($this->createMock(Redirect::class));
        $failure = new CookieSizeLimitReachedException(new Phrase('Cookie too large'));
        $messagePlugin = $this->createMock(MessagePlugin::class);
        $messagePlugin->method('afterRenderResult')->willThrowException($failure);
        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects($this->once())->method('error')->with('Cookie too large', ['exception' => $failure]);
        $response = $this->createMock(Http::class);
        $response->method('isRedirect')->willReturn(true);

        (new MoveRedirectMessagesToCookie($activation, $messageManager, $messagePlugin, $redirectFactory, $logger))
            ->execute(new Observer(['event' => new Event(['response' => $response])]));
    }

    public function testTheObserverRunsBeforeTheStorefrontResponseIsSent(): void
    {
        $events = simplexml_load_file(dirname(__DIR__, 3) . '/etc/frontend/events.xml');
        $observers = $events->xpath('//event[@name="controller_front_send_response_before"]/observer');

        $this->assertSame(MoveRedirectMessagesToCookie::class, (string)($observers[0]['instance'] ?? ''));
    }
}
