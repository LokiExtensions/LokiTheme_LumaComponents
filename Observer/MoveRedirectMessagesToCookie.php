<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use Magento\Framework\App\Response\Http;
use Magento\Framework\Controller\Result\RedirectFactory;
use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;
use Magento\Framework\Message\ManagerInterface;
use Magento\Theme\Controller\Result\MessagePlugin;
use Psr\Log\LoggerInterface;
use Throwable;

class MoveRedirectMessagesToCookie implements ObserverInterface
{
    public function __construct(
        private readonly ActivationConfig $activationConfig,
        private readonly ManagerInterface $messageManager,
        private readonly MessagePlugin $messagePlugin,
        private readonly RedirectFactory $redirectFactory,
        private readonly LoggerInterface $logger
    ) {
    }

    public function execute(Observer $observer): void
    {
        $response = $observer->getEvent()->getResponse();
        if (!$response instanceof Http || !$response->isRedirect() || !$this->activationConfig->isEnabledForStore()) {
            return;
        }

        $messages = $this->messageManager->getMessages();
        if ($messages->getCount() === 0) {
            return;
        }

        $items = $messages->getItems();

        $redirect = $this->redirectFactory->create();
        try {
            $this->messagePlugin->afterRenderResult($redirect, $redirect);
        } catch (Throwable $exception) {
            $this->messageManager->addMessages($items);
            $this->logger->error($exception->getMessage(), ['exception' => $exception]);
        }
    }
}
