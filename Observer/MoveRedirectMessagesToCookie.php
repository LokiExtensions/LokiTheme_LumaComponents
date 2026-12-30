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

class MoveRedirectMessagesToCookie implements ObserverInterface
{
    public function __construct(
        private readonly ActivationConfig $activationConfig,
        private readonly ManagerInterface $messageManager,
        private readonly MessagePlugin $messagePlugin,
        private readonly RedirectFactory $redirectFactory
    ) {
    }

    public function execute(Observer $observer): void
    {
        $response = $observer->getEvent()->getResponse();
        if (!$response instanceof Http || !$response->isRedirect() || !$this->activationConfig->isActive()) {
            return;
        }

        if ($this->messageManager->getMessages()->getCount() === 0) {
            return;
        }

        $redirect = $this->redirectFactory->create();
        $this->messagePlugin->afterRenderResult($redirect, $redirect);
    }
}
