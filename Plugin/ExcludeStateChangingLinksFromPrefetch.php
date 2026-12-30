<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Plugin;

use LokiTheme\LumaComponents\Config\ActivationConfig;

class ExcludeStateChangingLinksFromPrefetch
{
    private const HREF_PARTS = [
        '/multishipping/',
        '/paypal/',
        '/persistent/',
        '/directory/currency/',
        '___store=',
    ];

    public function __construct(
        private readonly ActivationConfig $activationConfig
    ) {
    }

    public function afterGetSpeculationRules(object $subject, array $result): array
    {
        if (!$this->activationConfig->isActive()) {
            return $result;
        }

        $selectors = array_map(static fn (string $part): string => '[href*="' . $part . '" i]', self::HREF_PARTS);
        foreach ($result as &$ruleSets) {
            foreach ($ruleSets as &$rule) {
                $rule['where']['and'][] = ['not' => ['selector_matches' => $selectors]];
            }
        }

        return $result;
    }
}
