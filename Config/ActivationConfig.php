<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Config;

class ActivationConfig
{
    public function __construct(
        private readonly ThemeConfig $themeConfig,
        private readonly ReplacementConfig $replacementConfig
    ) {
    }

    public function isActive(): bool
    {
        return $this->themeConfig->modifyCurrentTheme() && $this->replacementConfig->isReady();
    }
}
