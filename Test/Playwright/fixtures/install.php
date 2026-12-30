<?php
declare(strict_types=1);

use Magento\Catalog\Api\CategoryLinkManagementInterface;
use Magento\Catalog\Api\CategoryRepositoryInterface;
use Magento\Catalog\Api\Data\CategoryInterfaceFactory;
use Magento\Catalog\Api\Data\ProductCustomOptionInterfaceFactory;
use Magento\Catalog\Api\Data\ProductCustomOptionValuesInterfaceFactory;
use Magento\Catalog\Api\Data\ProductInterfaceFactory;
use Magento\Catalog\Api\ProductRepositoryInterface;
use Magento\Catalog\Model\ResourceModel\Category\CollectionFactory;
use Magento\Catalog\Model\ResourceModel\Product\CollectionFactory as ProductCollectionFactory;
use Magento\CatalogInventory\Api\StockRegistryInterface;
use Magento\Directory\Model\CurrencyFactory;
use Magento\Downloadable\Api\Data\LinkInterfaceFactory;
use Magento\Downloadable\Api\DomainManagerInterface;
use Magento\Framework\Api\Data\ImageContentInterfaceFactory;
use Magento\Catalog\Api\Data\ProductAttributeMediaGalleryEntryInterfaceFactory;
use Magento\Framework\App\Bootstrap;
use Magento\Framework\App\Config\Storage\WriterInterface;
use Magento\Framework\App\State;
use Magento\Store\Model\StoreFactory;
use Magento\Store\Model\StoreManagerInterface;

$refuse = static function (string $reason): never {
    throw new \RuntimeException('Luma E2E fixtures refused: ' . $reason);
};

if (PHP_SAPI !== 'cli') {
    $refuse('this script runs from the command line only');
}

if (getenv('LUMA_E2E_FIXTURES') !== '1') {
    $refuse('set LUMA_E2E_FIXTURES=1 to change the configuration of a disposable shop');
}

$root = (string)getenv('MAGENTO_ROOT');
if ($root === '' || !is_file($root . '/app/bootstrap.php')) {
    $refuse('MAGENTO_ROOT must point to a Magento installation');
}

require $root . '/app/bootstrap.php';

$objectManager = Bootstrap::create($root, $_SERVER)->getObjectManager();
if ($objectManager->get(State::class)->getMode() === State::MODE_PRODUCTION) {
    $refuse('the shop runs in production mode');
}

$objectManager->get(State::class)->setAreaCode('adminhtml');
$objectManager->configure(
    $objectManager->get(\Magento\Framework\ObjectManager\ConfigLoaderInterface::class)->load('adminhtml')
);
$products = $objectManager->get(ProductRepositoryInterface::class);
$storeManager = $objectManager->get(StoreManagerInterface::class);
$storeManager->setCurrentStore('admin');
$defaultStore = $storeManager->getStore('default');
$websiteId = (int)$defaultStore->getWebsiteId();

$objectManager->get(DomainManagerInterface::class)->addDomains(['example.com']);

$exists = static function (string $sku) use ($products): bool {
    try {
        $products->get($sku);
        return true;
    } catch (\Magento\Framework\Exception\NoSuchEntityException) {
        return false;
    }
};

$createProduct = static function (
    string $sku,
    string $name,
    string $type,
    float $price
) use (
    $objectManager,
    $websiteId
) {
    $product = $objectManager->get(ProductInterfaceFactory::class)->create();
    $product->setSku($sku)
        ->setName($name)
        ->setTypeId($type)
        ->setAttributeSetId(4)
        ->setPrice($price)
        ->setStatus(1)
        ->setVisibility(4)
        ->setWebsiteIds([$websiteId])
        ->setUrlKey($sku)
        ->setStockData(['qty' => 1000, 'is_in_stock' => 1, 'use_config_manage_stock' => 1])
        ->setCustomAttribute('tax_class_id', 0);
    if ($type !== 'downloadable') {
        $product->setWeight(1);
    }

    return $product;
};

if (!$exists('luma-e2e-options')) {
    $product = $createProduct('luma-e2e-options', 'Luma E2E Options', 'simple', 10.0);
    $product->setHasOptions(true)->setRequiredOptions(true);
    $option = static fn (array $data) => $objectManager->get(ProductCustomOptionInterfaceFactory::class)
        ->create(['data' => $data + ['product_sku' => 'luma-e2e-options', 'is_require' => true]]);
    $value = static fn (string $title, float $price) => $objectManager
        ->get(ProductCustomOptionValuesInterfaceFactory::class)
        ->create(['data' => ['title' => $title, 'price' => $price, 'price_type' => 'fixed']]);
    $product->setOptions([
        $option([
            'title' => 'Engraving',
            'type' => 'field',
            'price' => 2.0,
            'price_type' => 'fixed',
            'sort_order' => 1,
        ]),
        $option([
            'title' => 'Finish',
            'type' => 'drop_down',
            'values' => [$value('Matte', 0.0), $value('Gloss', 5.0)],
            'sort_order' => 2,
        ]),
        $option([
            'title' => 'Artwork',
            'type' => 'file',
            'file_extension' => 'png,txt',
            'price' => 0.0,
            'price_type' => 'fixed',
            'sort_order' => 3,
        ]),
    ]);

    $entries = [];
    foreach ([['one', 200, 30, 30], ['two', 30, 30, 200]] as $index => [$label, $red, $green, $blue]) {
        $image = imagecreatetruecolor(600, 600);
        imagefill($image, 0, 0, imagecolorallocate($image, $red, $green, $blue));
        ob_start();
        imagepng($image);
        $content = $objectManager->get(ImageContentInterfaceFactory::class)->create();
        $content->setBase64EncodedData(base64_encode((string)ob_get_clean()))
            ->setType('image/png')
            ->setName('luma-e2e-' . $label . '.png');
        $entry = $objectManager->get(ProductAttributeMediaGalleryEntryInterfaceFactory::class)->create();
        $entry->setMediaType('image')
            ->setLabel('Luma image ' . $label)
            ->setPosition($index + 1)
            ->setDisabled(false)
            ->setTypes($index === 0 ? ['image', 'small_image', 'thumbnail'] : [])
            ->setContent($content);
        $entries[] = $entry;
    }

    $product->setMediaGalleryEntries($entries);
    $products->save($product);
}

if (!$exists('luma-e2e-download')) {
    $product = $createProduct('luma-e2e-download', 'Luma E2E Download', 'downloadable', 10.0);
    $links = [];
    foreach (['Chapter one' => 3.0, 'Chapter two' => 4.0] as $title => $price) {
        $link = $objectManager->get(LinkInterfaceFactory::class)->create();
        $link->setTitle($title)
            ->setPrice($price)
            ->setLinkType('url')
            ->setLinkUrl('https://example.com/file.txt')
            ->setIsShareable(1)
            ->setNumberOfDownloads(0)
            ->setSortOrder(count($links));
        $links[] = $link;
    }

    $product->setLinksPurchasedSeparately(1)->setLinksTitle('Chapters');
    $product->getExtensionAttributes()->setDownloadableProductLinks($links);
    $products->save($product);
}

if (!$exists('luma-e2e-dates')) {
    $product = $createProduct('luma-e2e-dates', 'Luma E2E Dates', 'simple', 10.0);
    $product->setHasOptions(true)->setRequiredOptions(true);
    $options = [];
    foreach ([['Delivery date', 'date'], ['Appointment', 'date_time'], ['Pickup time', 'time']] as $sort => $data) {
        $options[] = $objectManager->get(ProductCustomOptionInterfaceFactory::class)->create(['data' => [
            'product_sku' => 'luma-e2e-dates',
            'title' => $data[0],
            'type' => $data[1],
            'is_require' => true,
            'price' => 1.0,
            'price_type' => 'fixed',
            'sort_order' => $sort,
        ]]);
    }

    $product->setOptions($options);
    $products->save($product);
}

if (!$exists('luma-e2e-msrp')) {
    $product = $createProduct('luma-e2e-msrp', 'Luma E2E Minimum Advertised', 'simple', 10.0);
    $product->setCustomAttribute('msrp', 20);
    $product->setCustomAttribute('msrp_display_actual_price_type', 1);
    $products->save($product);
}

if (!$exists('luma-e2e-related')) {
    $product = $createProduct('luma-e2e-related', 'Luma E2E With Related', 'simple', 10.0);
    $links = [];
    foreach (['loki-sample-mjolnir', 'loki-sample-groot-plant-pot'] as $position => $linkedSku) {
        $links[] = $objectManager->get(\Magento\Catalog\Api\Data\ProductLinkInterfaceFactory::class)->create()
            ->setSku('luma-e2e-related')
            ->setLinkType('related')
            ->setLinkedProductSku($linkedSku)
            ->setLinkedProductType('simple')
            ->setPosition($position);
    }

    $product->setProductLinks($links);
    $products->save($product);
}

$attributeCode = 'luma_e2e_size';
$eavConfig = $objectManager->get(\Magento\Eav\Model\Config::class);
if (!$eavConfig->getAttribute('catalog_product', $attributeCode)->getId()) {
    $attribute = $objectManager->create(\Magento\Catalog\Model\ResourceModel\Eav\Attribute::class);
    $attribute->addData([
        'entity_type_id' => $eavConfig->getEntityType('catalog_product')->getId(),
        'attribute_code' => $attributeCode,
        'frontend_label' => ['Luma size'],
        'frontend_input' => 'select',
        'backend_type' => 'int',
        'is_user_defined' => 1,
        'is_global' => 1,
        'used_in_product_listing' => 1,
        'swatch_input_type' => 'text',
        'optiontext' => [
            'order' => ['option_0' => 1, 'option_1' => 2],
            'value' => ['option_0' => ['Small'], 'option_1' => ['Large']],
        ],
        'swatchtext' => ['value' => ['option_0' => ['S'], 'option_1' => ['L']]],
    ]);
    $attribute->save();
    $setup = $objectManager->create(\Magento\Eav\Setup\EavSetup::class);
    $attributeGroup = $setup->getDefaultAttributeGroupId('catalog_product', 4);
    $setup->addAttributeToSet('catalog_product', 4, $attributeGroup, $attributeCode);
    $eavConfig->clear();
}

if (!$exists('luma-e2e-swatch')) {
    $attribute = $objectManager->create(\Magento\Catalog\Model\ResourceModel\Eav\Attribute::class)
        ->loadByCode('catalog_product', $attributeCode);
    $children = [];
    $values = [];
    foreach ($attribute->setStoreId(0)->getSource()->getAllOptions(false) as $index => $option) {
        $sku = 'luma-e2e-swatch-' . $index;
        $child = $createProduct($sku, 'Luma E2E Swatch ' . $option['label'], 'simple', 10.0 + $index * 5);
        $child->setVisibility(1);
        $child->setCustomAttribute($attributeCode, $option['value']);
        $children[] = (int)$products->save($child)->getId();
        $values[] = [
            'label' => $option['label'],
            'attribute_id' => $attribute->getId(),
            'value_index' => $option['value'],
        ];
    }

    $product = $createProduct('luma-e2e-swatch', 'Luma E2E Swatch', 'configurable', 10.0);
    $product->getExtensionAttributes()->setConfigurableProductOptions(
        $objectManager->get(\Magento\ConfigurableProduct\Helper\Product\Options\Factory::class)->create([[
            'attribute_id' => $attribute->getId(),
            'code' => $attributeCode,
            'label' => 'Luma size',
            'position' => 0,
            'values' => $values,
        ]])
    );
    $product->getExtensionAttributes()->setConfigurableProductLinks($children);
    $products->save($product);

    $stockRegistry = $objectManager->get(StockRegistryInterface::class);
    $stockItem = $stockRegistry->getStockItemBySku('luma-e2e-swatch');
    $stockItem->setIsInStock(true);
    $stockRegistry->updateStockItemBySku('luma-e2e-swatch', $stockItem);
}

if (!$exists('luma-e2e-limited')) {
    $product = $createProduct('luma-e2e-limited', 'Luma E2E Limited Text', 'simple', 10.0);
    $product->setHasOptions(true)->setRequiredOptions(true);
    $product->setOptions([
        $objectManager->get(ProductCustomOptionInterfaceFactory::class)->create(['data' => [
            'product_sku' => 'luma-e2e-limited',
            'title' => 'Initials',
            'type' => 'field',
            'is_require' => true,
            'max_characters' => 5,
            'price' => 0.0,
            'price_type' => 'fixed',
            'sort_order' => 1,
        ]]),
    ]);
    $products->save($product);
}

if (!$exists('luma-e2e-video')) {
    $product = $createProduct('luma-e2e-video', 'Luma E2E Video', 'simple', 10.0);
    $entries = [];
    foreach (['image' => 'Still', 'external-video' => 'Trailer'] as $mediaType => $label) {
        $image = imagecreatetruecolor(600, 600);
        imagefill($image, 0, 0, imagecolorallocate($image, 30, count($entries) * 200, 30));
        ob_start();
        imagepng($image);
        $content = $objectManager->get(ImageContentInterfaceFactory::class)->create();
        $content->setBase64EncodedData(base64_encode((string)ob_get_clean()))
            ->setType('image/png')
            ->setName('luma-e2e-video-' . count($entries) . '.png');
        $entry = $objectManager->get(ProductAttributeMediaGalleryEntryInterfaceFactory::class)->create();
        $entry->setMediaType($mediaType)
            ->setLabel($label)
            ->setPosition(count($entries) + 1)
            ->setDisabled(false)
            ->setTypes($entries === [] ? ['image', 'small_image', 'thumbnail'] : [])
            ->setContent($content);
        if ($mediaType === 'external-video') {
            $video = $objectManager->get(\Magento\Framework\Api\Data\VideoContentInterfaceFactory::class)->create();
            $video->setMediaType($mediaType)
                ->setVideoProvider('youtube')
                ->setVideoUrl('https://www.youtube.com/watch?v=aqz-KE-bpKQ')
                ->setVideoTitle($label)
                ->setVideoDescription($label)
                ->setVideoMetadata('');
            $extension = $objectManager
                ->get(\Magento\Catalog\Api\Data\ProductAttributeMediaGalleryEntryExtensionFactory::class)
                ->create();
            $extension->setVideoContent($video);
            $entry->setExtensionAttributes($extension);
        }

        $entries[] = $entry;
    }

    $product->setMediaGalleryEntries($entries);
    $products->save($product);
}

$taxAttribute = 'luma_e2e_fpt';
if (!$objectManager->get(\Magento\Eav\Model\Config::class)->getAttribute('catalog_product', $taxAttribute)->getId()) {
    $setup = $objectManager->create(\Magento\Eav\Setup\EavSetup::class);
    $setup->addAttribute('catalog_product', $taxAttribute, [
        'type' => 'static',
        'input' => 'weee',
        'backend' => \Magento\Weee\Model\Attribute\Backend\Weee\Tax::class,
        'label' => 'Luma recycling fee',
        'required' => false,
        'user_defined' => true,
        'global' => 2,
        'used_in_product_listing' => true,
    ]);
    $setup->addAttributeToSet(
        'catalog_product',
        4,
        $setup->getDefaultAttributeGroupId('catalog_product', 4),
        $taxAttribute
    );
    $objectManager->get(\Magento\Eav\Model\Config::class)->clear();
}

if (!$exists('luma-e2e-fee')) {
    $product = $createProduct('luma-e2e-fee', 'Luma E2E Recycling Fee', 'simple', 10.0);
    $product->setData($taxAttribute, [['website_id' => 0, 'country' => 'US', 'state' => 0, 'value' => '2.00']]);
    $product->save();
}

$categories = $objectManager->get(CollectionFactory::class)->create()
    ->addAttributeToFilter('url_key', 'luma-e2e-category');
if ($categories->getSize() === 0) {
    $category = $objectManager->get(CategoryInterfaceFactory::class)->create();
    $category->setName('Luma E2E Category')
        ->setParentId((int)$storeManager->getGroup($defaultStore->getStoreGroupId())->getRootCategoryId())
        ->setIsActive(true)
        ->setIncludeInMenu(true)
        ->setCustomAttribute('url_key', 'luma-e2e-category')
        ->setCustomAttribute('is_anchor', 1);
    $category = $objectManager->get(CategoryRepositoryInterface::class)->save($category);
} else {
    $category = $categories->getFirstItem();
}

$collection = $objectManager->get(ProductCollectionFactory::class)->create()
    ->addAttributeToFilter('visibility', ['neq' => 1]);
foreach ($collection as $product) {
    $objectManager->get(CategoryLinkManagementInterface::class)->assignProductToCategories(
        $product->getSku(),
        $product->getSku() === 'luma-e2e-fee'
            ? []
            : array_unique([...$products->get($product->getSku())->getCategoryIds(), $category->getId()])
    );
}

$children = $objectManager->get(CollectionFactory::class)->create()
    ->addAttributeToFilter('url_key', 'luma-e2e-sub');
if ($children->getSize() === 0) {
    $child = $objectManager->get(CategoryInterfaceFactory::class)->create();
    $child->setName('Luma E2E Sub')
        ->setParentId((int)$category->getId())
        ->setIsActive(true)
        ->setIncludeInMenu(true)
        ->setCustomAttribute('url_key', 'luma-e2e-sub');
    $objectManager->get(CategoryRepositoryInterface::class)->save($child);
}

$writer = $objectManager->get(WriterInterface::class);
$store = $objectManager->get(StoreFactory::class)->create()->load('luma_second', 'code');
if (!$store->getId()) {
    $store->setCode('luma_second')
        ->setName('Luma Second')
        ->setWebsiteId($websiteId)
        ->setGroupId($defaultStore->getStoreGroupId())
        ->setIsActive(1)
        ->save();
}

$themeProvider = $objectManager->get(\Magento\Framework\View\Design\Theme\ThemeProviderInterface::class);
$themeId = $objectManager->get(\Magento\Framework\App\Config\ScopeConfigInterface::class)
    ->getValue('design/theme/theme_id', 'store', 'default');
$theme = $themeId
    ? $themeProvider->getThemeById((int)$themeId)
    : $themeProvider->getThemeByFullPath('frontend/Magento/luma');
$themeId = (int)$theme->getId();
$writer->save('design/theme/theme_id', $themeId);
$writer->save('design/theme/theme_id', $themeId, 'stores', (int)$store->getId());
$writer->save('LokiTheme_LumaComponents/general/themes', $theme->getThemePath() . ',Loki/luma');
$writer->save('currency/options/base', 'EUR');
$writer->save('currency/options/default', 'EUR');
$writer->save('currency/options/allow', 'EUR,USD');
$writer->save('csp/mode/storefront/report_only', 0);
$writer->save('csp/policies/storefront/scripts/inline', 0);
$writer->save('csp/policies/storefront/scripts/eval', 0);
$writer->save('customer/captcha/enable', 0);
$writer->save('loki_checkout/general/theme', 'onestep');
$writer->save('sales/msrp/enabled', 1);
$writer->save('sales/gift_options/allow_order', 1);
$writer->save('sales/gift_options/allow_items', 1);
$writer->save('system/smtp/disable', 1);
$writer->save('sales/cancellation/enabled', 1);
$writer->save('tax/weee/enable', 1);
$writer->save('tax/weee/display', 1);
$config = $objectManager->create(\Magento\Config\Model\Config::class);
$config->setDataByPath('customer/address/dob_show', 'opt');
$config->save();
$writer->save('customer/password/password_reset_protection_type', 0);
$secondStore = (int)$store->getId();
$writer->save('web/cookie/cookie_restriction', 1, 'stores', $secondStore);
$writer->save('customer/captcha/enable', 1, 'stores', $secondStore);
$writer->save('customer/captcha/forms', 'contact_us', 'stores', $secondStore);
$writer->save('customer/captcha/mode', 'always', 'stores', $secondStore);
$writer->save('catalog/review/allow_guest', 1);
$writer->save('newsletter/subscription/allow_guest_subscribe', 1);
$writer->save('newsletter/subscription/confirm', 0);
$objectManager->get(CurrencyFactory::class)->create()->saveRates(['EUR' => ['EUR' => 1, 'USD' => 2]]);

$pages = $objectManager->get(\Magento\Cms\Api\PageRepositoryInterface::class);
$page = $objectManager->get(\Magento\Cms\Model\PageFactory::class)->create()->load('luma-e2e-widgets', 'identifier');
$condition = '^[`type`:`Magento||CatalogWidget||Model||Rule||Condition||Combine`,'
    . '`aggregator`:`all`,`value`:`1`,`new_child`:``^]';
$swatchOnly = '^[`type`:`Magento||CatalogWidget||Model||Rule||Condition||Product`,'
    . '`attribute`:`sku`,`operator`:`==`,`value`:`luma-e2e-swatch`^]';
$page->addData([
    'identifier' => 'luma-e2e-widgets',
    'title' => 'Luma E2E Widgets',
    'page_layout' => '1column',
    'is_active' => 1,
    'store_id' => [0],
    'content' => '{{widget type="Magento\Catalog\Block\Widget\RecentlyViewed" uiComponent="widget_recently_viewed"'
        . ' page_size="5" show_attributes="name,image,price" template="product/widget/viewed/grid.phtml"}}'
        . '{{widget type="Magento\Catalog\Block\Widget\RecentlyCompared" uiComponent="widget_recently_compared"'
        . ' page_size="5" show_attributes="name,image,price" template="product/widget/compared/grid.phtml"}}'
        . '{{widget type="Magento\CatalogWidget\Block\Product\ProductsList" show_pager="0" products_count="1"'
        . ' template="Magento_CatalogWidget::product/widget/content/grid.phtml"'
        . ' conditions_encoded="^[`1`:' . $condition . ',`1--1`:' . $swatchOnly . '^]"}}',
]);
$pages->save($page);

$ratings = $objectManager->get(\Magento\Review\Model\ResourceModel\Rating\CollectionFactory::class)->create()
    ->addFieldToFilter('rating_code', 'Quality');
foreach ($ratings as $rating) {
    $rating->setRatingCodes([])
        ->setStores([0, (int)$defaultStore->getId(), (int)$store->getId()])
        ->setIsActive(1)
        ->save();
}

foreach ($objectManager->get(\Magento\Indexer\Model\Indexer\CollectionFactory::class)->create() as $indexer) {
    $indexer->reindexAll();
}

$shippedEmail = 'luma-e2e-shipped@example.com';
$customers = $objectManager->get(\Magento\Customer\Api\CustomerRepositoryInterface::class);
try {
    $customer = $customers->get($shippedEmail, $websiteId);
} catch (\Magento\Framework\Exception\NoSuchEntityException) {
    $newCustomer = $objectManager->get(\Magento\Customer\Api\Data\CustomerInterfaceFactory::class)->create()
        ->setWebsiteId($websiteId)
        ->setStoreId((int)$defaultStore->getId())
        ->setEmail($shippedEmail)
        ->setFirstname('Ada')
        ->setLastname('Lovelace');
    $customer = $objectManager->get(\Magento\Customer\Api\AccountManagementInterface::class)
        ->createAccount($newCustomer, 'Luma-E2E-Passw0rd!');
}

$orderSearch = $objectManager->get(\Magento\Framework\Api\SearchCriteriaBuilder::class)
    ->addFilter('customer_id', $customer->getId())
    ->create();
$orders = $objectManager->get(\Magento\Sales\Api\OrderRepositoryInterface::class)->getList($orderSearch);
if ($orders->getTotalCount() === 0) {
    $storeManager->setCurrentStore((int)$defaultStore->getId());
    $carts = $objectManager->get(\Magento\Quote\Api\CartRepositoryInterface::class);
    $cartManagement = $objectManager->get(\Magento\Quote\Api\CartManagementInterface::class);
    $cartId = (int)$cartManagement->createEmptyCartForCustomer((int)$customer->getId());
    $quote = $carts->get($cartId);
    $quote->setStoreId((int)$defaultStore->getId());
    $quote->addProduct($products->get('loki-sample-mjolnir', false, (int)$defaultStore->getId(), true), 1);
    $address = [
        'firstname' => 'Ada',
        'lastname' => 'Lovelace',
        'street' => 'Teststreet 1',
        'city' => 'Amsterdam',
        'postcode' => '1012 AB',
        'country_id' => 'NL',
        'telephone' => '0612345678',
    ];
    $quote->getBillingAddress()->addData($address);
    $quote->getShippingAddress()->addData($address)
        ->setCollectShippingRates(true)
        ->setShippingMethod('flatrate_flatrate');
    $quote->getPayment()->importData(['method' => 'checkmo']);
    $quote->collectTotals();
    $carts->save($quote);
    $orderId = (int)$cartManagement->placeOrder($cartId);

    $track = $objectManager->get(\Magento\Sales\Api\Data\ShipmentTrackCreationInterfaceFactory::class)->create()
        ->setCarrierCode('custom')
        ->setTitle('Luma E2E Carrier')
        ->setTrackNumber('LUMA-E2E-TRACK');
    $objectManager->get(\Magento\Sales\Api\ShipOrderInterface::class)
        ->execute($orderId, [], false, false, null, [$track]);
    $storeManager->setCurrentStore('admin');
}

$objectManager->get(\Magento\Framework\App\Cache\Manager::class)->setEnabled(['full_page'], true);
$objectManager->get(\Magento\Framework\App\Cache\Manager::class)->flush(
    $objectManager->get(\Magento\Framework\App\Cache\Manager::class)->getAvailableTypes()
);

fwrite(STDOUT, 'Luma E2E fixtures ready' . PHP_EOL);
