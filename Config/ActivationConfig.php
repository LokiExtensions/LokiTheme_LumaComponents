<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Config;

use Magento\Framework\ObjectManager\ResetAfterRequestInterface;
use Magento\Framework\View\DesignInterface;
use Magento\Store\Model\StoreManagerInterface;

class ActivationConfig implements ResetAfterRequestInterface
{
    private array $results = [];

    public function __construct(
        private readonly ThemeConfig $themeConfig,
        private readonly ReplacementConfig $replacementConfig,
        private readonly StoreManagerInterface $storeManager,
        private readonly DesignInterface $design,
        private readonly LegacyFallbackConfig $legacyFallbackConfig
    ) {
    }

    public function isActive(): bool
    {
        return $this->isEnabledForStore() && !$this->legacyFallbackConfig->appliesToRequest();
    }

    public function isEnabledForStore(): bool
    {
        $context = $this->storeManager->getStore()->getId() . ':' . $this->design->getDesignTheme()->getThemePath();

        return $this->results[$context]
            ??= $this->themeConfig->modifyCurrentTheme()
                && $this->replacementConfig->isReady()
                && !$this->legacyFallbackConfig->appliesToStore();
    }

    public function _resetState(): void // phpcs:ignore PSR2.Methods.MethodDeclaration.Underscore
    {
        $this->results = [];
    }
}
