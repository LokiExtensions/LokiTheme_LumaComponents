<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Observer;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;
use Magento\Framework\View\Element\Template;
use Magento\GiftMessage\Block\Message\Inline;
use Magento\Store\Model\StoreManagerInterface;

class ReplaceCoreTemplates implements ObserverInterface
{
    private const REPLACEMENTS = [
        'Magento_Customer::widget/dob.phtml' => 'customer/dob.phtml',
        'Magento_Msrp::product/price/msrp.phtml' => 'catalog/msrp.phtml',
        'Magento_ReCaptchaFrontendUi::recaptcha.phtml' => 'recaptcha/widget.phtml',
        'Magento_ReCaptchaNewsletter::recaptcha_newsletter.phtml' => 'recaptcha/widget.phtml',
        'Magento_Swatches::product/listing/renderer.phtml' => 'catalog/listing-swatches.phtml',
        'Magento_Paypal::express/shortcut.phtml' => 'paypal/shortcut.phtml',
        'Magento_Paypal::express/shortcut_button.phtml' => 'paypal/shortcut.phtml',
        'Magento_Paypal::express/in-context/shortcut/button.phtml' => 'paypal/shortcut.phtml',
    ];

    private const HISTORY_WIDGET = '~^(?:Magento_Catalog::)?product/widget/(viewed|compared)/'
        . '(?:grid|list|sidebar)\.phtml$~';

    public function __construct(
        private readonly ActivationConfig $activationConfig,
        private readonly StoreManagerInterface $storeManager
    ) {
    }

    public function execute(Observer $observer): void
    {
        $block = $observer->getEvent()->getBlock();
        if (!$block instanceof Template) {
            return;
        }

        $template = (string)$block->getTemplate();
        $key = str_starts_with($template, 'express/') ? $block->getModuleName() . '::' . $template : $template;
        $replacement = self::REPLACEMENTS[$key] ?? null;
        if ($block instanceof Inline && $block->getCheckoutType() === 'multishipping_address') {
            $replacement = 'multishipping/gift-message.phtml';
        }

        $isHistoryWidget = preg_match(self::HISTORY_WIDGET, $template, $widget) === 1;
        if (($replacement === null && !$isHistoryWidget) || !$this->activationConfig->isActive()) {
            return;
        }

        if ($isHistoryWidget) {
            $replacement = 'catalog/recent.phtml';
            $block->setData('loki_history', $widget[1]);
            $block->setData('loki_store', $this->storeManager->getStore());
        }

        /** @phpstan-ignore-next-line The template of an existing block can only be replaced by its setter */
        $block->setTemplate('LokiTheme_LumaComponents::' . $replacement);
    }
}
