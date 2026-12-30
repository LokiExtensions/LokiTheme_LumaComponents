<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Template;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class PayPalPrefetchTest extends TestCase
{
    #[DataProvider('templates')]
    public function testLinksWithSideEffectsAreNeverPrefetched(string $template, int $links): void
    {
        $source = (string)file_get_contents(dirname(__DIR__, 3) . '/view/frontend/templates/paypal/' . $template);
        preg_match_all('~<a\s[^>]*class="[^"]*do-not-prerender[^"]*"[^>]*rel="nofollow"~', $source, $guarded);

        $this->assertCount($links, $guarded[0]);
    }

    public static function templates(): array
    {
        return [
            'start' => ['shortcut.phtml', 1],
            'edit' => ['review.phtml', 2],
            'cancel' => ['billing-agreement.phtml', 1],
        ];
    }
}
