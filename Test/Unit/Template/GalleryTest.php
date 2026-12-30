<?php

declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Template;

use Magento\Framework\DataObject;
use Magento\Framework\Escaper;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class GalleryTest extends TestCase
{
    public int $galleryImageCalls = 0;

    public static function images(): array
    {
        $first = ['medium_image_url' => '/first.jpg', 'is_main' => false];
        $main = ['medium_image_url' => '/main.jpg', 'is_main' => true];

        return [
            'view model of Magento 2.4.9' => [['/from-view-model.jpg', [$first, $main]], '/from-view-model.jpg'],
            'main image without view model' => [[null, [$first, $main]], '/main.jpg'],
            'first image without a main one' => [[null, [$first]], '/first.jpg'],
            'placeholder without images' => [[null, []], '/placeholder.jpg'],
        ];
    }

    /**
     * @dataProvider images
     */
    #[DataProvider('images')]
    public function testMainImage(array $gallery, string $expected): void
    {
        $html = $this->render(...$gallery);

        $this->assertStringContainsString('<a data-gallery-full href="' . $expected . '">', $html);
        $this->assertStringContainsString('src="' . $expected . '"', $html);
    }

    public function testGalleryImagesAreBuiltOnce(): void
    {
        $this->render(null, [['medium_image_url' => '/first.jpg', 'is_main' => false]]);

        $this->assertSame(1, $this->galleryImageCalls);
    }

    private function render(?string $viewModelImage, array $images): string
    {
        $viewModel = $viewModelImage === null ? null : new class ($viewModelImage) {
            public function __construct(private readonly string $url)
            {
            }

            public function getMainProductImage(): string
            {
                return $this->url;
            }
        };
        $imageHelper = new class () {
            public function getDefaultPlaceholderUrl(): string
            {
                return '/placeholder.jpg';
            }
        };
        $block = new class (
            ['view_model' => $viewModel, 'imageHelper' => $imageHelper],
            array_map(static fn (array $image) => new DataObject($image), $images),
            $this
        ) {
            public function __construct(
                private readonly array $data,
                private readonly array $images,
                private readonly GalleryTest $test
            ) {
            }

            public function getData(string $key): ?object
            {
                return $this->data[$key];
            }

            public function getGalleryImagesJson(): string
            {
                return '[]';
            }

            public function getGalleryImages(): object
            {
                $this->test->galleryImageCalls++;

                return new class ($this->images) {
                    public function __construct(private readonly array $images)
                    {
                    }

                    public function getItems(): array
                    {
                        return $this->images;
                    }

                    public function getFirstItem(): DataObject
                    {
                        return $this->images[0] ?? new DataObject();
                    }
                };
            }

            public function isMainImage(DataObject $image): bool
            {
                return (bool)$image->getData('is_main');
            }

            public function getProduct(): DataObject
            {
                return new DataObject(['name' => 'Product']);
            }
        };
        $escaper = $this->createStub(Escaper::class);
        foreach (['escapeHtml', 'escapeHtmlAttr', 'escapeUrl'] as $method) {
            $escaper->method($method)->willReturnCallback(static fn ($value) => (string)$value);
        }

        ob_start();
        include dirname(__DIR__, 3) . '/view/frontend/templates/catalog/gallery.phtml';

        return (string)ob_get_clean();
    }
}
