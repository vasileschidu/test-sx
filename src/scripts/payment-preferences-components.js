(function () {
  var sharedSvgIdCounter = 0;

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function buildAccountActionMenu(type, id) {
    var safeType = type === "check" ? "check" : "bank";
    var safeId = escapeHtml(id);
    var editAttr =
      safeType === "bank"
        ? "data-edit-bank-account-id"
        : "data-edit-check-address-id";
    var deleteAttr =
      safeType === "bank"
        ? "data-delete-bank-account-id"
        : "data-delete-check-address-id";

    return (
      "" +
      '<el-dropdown class="inline-block">' +
      '  <button type="button" class="shrink-0 rounded-md p-1.5 text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-600 active:bg-gray-200 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:active:bg-white/10 cursor-pointer">' +
      '    <span class="sr-only">Open options</span>' +
      '    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4"><path d="M10 3a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM10 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM11.5 15.5a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0Z"/></svg>' +
      "  </button>" +
      '  <el-menu anchor="bottom end" popover class="min-w-32 rounded-md bg-white shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(2)] dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10 transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none">' +
      '    <div class="py-1">' +
      '      <button type="button" ' +
      editAttr +
      '="' +
      safeId +
      '" class="flex w-full items-center gap-3 px-3 py-2 text-left text-sm font-medium text-gray-700 hover:bg-gray-100 focus:bg-gray-100 focus:text-gray-900 focus:outline-hidden dark:text-gray-300 dark:hover:bg-white/5 dark:focus:bg-white/5 dark:focus:text-white cursor-pointer">' +
      '        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M2.69533 14.7623L1.43355 17.9168C1.27028 18.3249 1.67532 18.73 2.08348 18.5667L5.23795 17.3049C5.74091 17.1037 6.19777 16.8025 6.58081 16.4194L17.5 5.50072C18.3284 4.67229 18.3284 3.32914 17.5 2.50072C16.6716 1.67229 15.3284 1.67229 14.5 2.50071L3.58081 13.4194C3.19777 13.8025 2.89652 14.2593 2.69533 14.7623Z" fill="#6B7280"/></svg>' +
      "        <span>Edit</span>" +
      "      </button>" +
      '      <button type="button" ' +
      deleteAttr +
      '="' +
      safeId +
      '" class="flex w-full items-center gap-3 px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50 focus:bg-red-50 focus:text-red-700 focus:outline-hidden dark:text-red-400 dark:hover:bg-red-500/10 dark:focus:bg-red-500/10 dark:focus:text-red-300 cursor-pointer">' +
      '        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M11.25 1C12.7688 1 14 2.23122 14 3.75V4.19238C14.7952 4.26939 15.5839 4.3694 16.3652 4.49121C16.7744 4.555 17.0549 4.93847 16.9912 5.34766C16.9274 5.75685 16.544 6.0373 16.1348 5.97363C16.0854 5.96593 16.0358 5.95771 15.9863 5.9502L15.1445 16.4697C15.03 17.8987 13.8369 19 12.4033 19H7.59668C6.16309 19 4.97002 17.8987 4.85547 16.4697L4.01367 5.9502C3.96434 5.9577 3.91451 5.96595 3.86523 5.97363C3.45613 6.03717 3.07257 5.75678 3.00879 5.34766C2.94514 4.93848 3.22558 4.555 3.63477 4.49121C4.41615 4.3694 5.20478 4.2694 6 4.19238V3.75C6 2.23122 7.23122 1 8.75 1H11.25ZM7.7998 7.00098C7.38607 7.01769 7.0645 7.36649 7.08105 7.78027L7.38086 15.2803C7.39757 15.694 7.74637 16.0156 8.16016 15.999C8.57399 15.9824 8.89644 15.6336 8.87988 15.2197L8.5791 7.71973C8.56238 7.30599 8.21358 6.98442 7.7998 7.00098ZM12.2002 7.00098C11.7864 6.98443 11.4376 7.30599 11.4209 7.71973L11.1211 15.2197C11.1045 15.6335 11.4261 15.9823 11.8398 15.999C12.2536 16.0156 12.6024 15.694 12.6191 15.2803L12.9199 7.78027C12.9365 7.36644 12.614 7.01761 12.2002 7.00098ZM8.75 2.5C8.05964 2.5 7.5 3.05964 7.5 3.75V4.0752C8.32703 4.02543 9.16061 4 10 4C10.8394 4 11.673 4.02544 12.5 4.0752V3.75C12.5 3.05964 11.9404 2.5 11.25 2.5H8.75Z" fill="#DC2626"/></svg>' +
      "        <span>Delete</span>" +
      "      </button>" +
      "    </div>" +
      "  </el-menu>" +
      "</el-dropdown>"
    );
  }

  function maskRouting(routing) {
    var digits = String(routing || "").replace(/\D/g, "");
    if (!digits) return "--";
    return "•••••" + digits.slice(-4);
  }

  function createChevronIcon() {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-5"><path fill-rule="evenodd" d="M7.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06L8.28 14.78a.75.75 0 1 1-1.06-1.06L10.94 10 7.22 6.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>';
  }

  function createRevealIcons() {
    return (
      "" +
      '<svg data-icon="reveal" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 text-blue-500 dark:text-blue-400"><path d="M8 10C9.10457 10 10 9.10457 10 8C10 6.89543 9.10457 6 8 6C6.89543 6 6 6.89543 6 8C6 9.10457 6.89543 10 8 10Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M0.882274 7.63113C1.87378 4.65047 4.68527 2.5 8.00035 2.5C11.3139 2.5 14.1243 4.64848 15.117 7.62697C15.1973 7.86768 15.1973 8.12812 15.1172 8.36887C14.1257 11.3495 11.3142 13.5 7.99918 13.5C4.68565 13.5 1.87522 11.3515 0.882492 8.37303C0.802265 8.13233 0.802188 7.87188 0.882274 7.63113ZM11.5 8C11.5 9.933 9.933 11.5 8 11.5C6.067 11.5 4.5 9.933 4.5 8C4.5 6.067 6.067 4.5 8 4.5C9.933 4.5 11.5 6.067 11.5 8Z"/></svg>' +
      '<svg data-icon="hide" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 hidden text-blue-500 dark:text-blue-400"><path d="M2.35355 1.64645C2.15829 1.45118 1.84171 1.45118 1.64645 1.64645C1.45118 1.84171 1.45118 2.15829 1.64645 2.35355L13.6464 14.3536C13.8417 14.5488 14.1583 14.5488 14.3536 14.3536C14.5488 14.1583 14.5488 13.8417 14.3536 13.6464L2.35355 1.64645Z"/><path d="M15.1172 8.36887C14.7546 9.45913 14.1484 10.4383 13.3631 11.2418L11.2975 9.17615C11.4286 8.80857 11.5 8.41262 11.5 8C11.5 6.067 9.933 4.5 8 4.5C7.58738 4.5 7.19143 4.5714 6.82385 4.70253L5.17265 3.05133C6.04522 2.69587 6.99985 2.5 8.00035 2.5C11.3139 2.5 14.1243 4.64848 15.117 7.62697C15.1973 7.86768 15.1973 8.12812 15.1172 8.36887Z"/><path d="M10.5 8C10.5 8.12011 10.4915 8.23824 10.4752 8.35383L7.64617 5.52485C7.76176 5.50847 7.87989 5.5 8 5.5C9.38071 5.5 10.5 6.61929 10.5 8Z"/><path d="M8.35383 10.4752L5.52485 7.64617C5.50847 7.76176 5.5 7.87989 5.5 8C5.5 9.38071 6.61929 10.5 8 10.5C8.12011 10.5 8.23824 10.4915 8.35383 10.4752Z"/><path d="M4.5 8C4.5 7.58738 4.5714 7.19143 4.70253 6.82385L2.63662 4.75794C1.85124 5.56148 1.24498 6.54076 0.882274 7.63113C0.802188 7.87188 0.802265 8.13233 0.882492 8.37303C1.87522 11.3515 4.68565 13.5 7.99918 13.5C8.9998 13.5 9.95455 13.3041 10.8272 12.9485L9.17615 11.2975C8.80857 11.4286 8.41262 11.5 8 11.5C6.067 11.5 4.5 9.933 4.5 8Z"/></svg>'
    );
  }

  function nextSharedSvgId(prefix) {
    sharedSvgIdCounter += 1;
    return prefix + "-" + sharedSvgIdCounter;
  }

  function formatCardNumber(value) {
    return String(value || "")
      .replace(/\D/g, "")
      .replace(/(\d{4})(?=\d)/g, "$1 ")
      .trim();
  }

  function toDomIdSuffix(value) {
    return String(value || "item").replace(/[^a-zA-Z0-9_-]/g, "-");
  }

  function getCardBrandLogoMarkup(brand, size) {
    var normalized = String(brand || "").toLowerCase();
    if (normalized === "american express") normalized = "amex";
    if (normalized === "master card") normalized = "mastercard";

    if (normalized === "mastercard") {
      if (size === "small") {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 17 11" fill="none" aria-label="Mastercard" role="img" class="block h-[6px] w-auto"><path d="M10.3235 1.07422H5.92871V8.97237H10.3235V1.07422Z" fill="#FF5F00"/><path d="M6.20784 5.02337C6.20703 4.26262 6.37933 3.51165 6.7117 2.82733C7.04407 2.14302 7.52779 1.5433 8.12622 1.0736C7.38526 0.491278 6.49541 0.129168 5.55838 0.028653C4.62135 -0.0718617 3.67494 0.0932747 2.82732 0.505189C1.97971 0.917103 1.26507 1.55918 0.765105 2.35803C0.265136 3.15687 0 4.08027 0 5.02268C0 5.96508 0.265136 6.88848 0.765105 7.68733C1.26507 8.48617 1.97971 9.12825 2.82732 9.54016C3.67494 9.95208 4.62135 10.1172 5.55838 10.0167C6.49541 9.91618 7.38526 9.55407 8.12622 8.97175C7.52797 8.50219 7.04436 7.9027 6.71201 7.21865C6.37965 6.53459 6.20724 5.7839 6.20784 5.02337V5.02337Z" fill="#EB001B"/><path d="M16.2529 5.02395C16.2529 5.96643 15.9877 6.88988 15.4877 7.68876C14.9876 8.48764 14.2729 9.1297 13.4251 9.54155C12.5774 9.95341 11.6309 10.1184 10.6938 10.0178C9.75675 9.91712 8.86689 9.55483 8.12598 8.97233C8.72399 8.50235 9.20746 7.9027 9.53991 7.2186C9.87236 6.53451 10.0451 5.78385 10.0451 5.02326C10.0451 4.26266 9.87236 3.512 9.53991 2.82791C9.20746 2.14381 8.72399 1.54416 8.12598 1.07418C8.86689 0.491677 9.75675 0.12939 10.6938 0.0287313C11.6309 -0.0719277 12.5774 0.0931024 13.4251 0.504958C14.2729 0.916813 14.9876 1.55888 15.4877 2.35775C15.9877 3.15663 16.2529 4.08008 16.2529 5.02256V5.02395Z" fill="#F79E1B"/></svg>';
      }
      // Figma "Logo/Brand Flag/mastercard/Light": a 24x16 flag, same size and corner radius as the Visa one.
      return (
        '<span role="img" aria-label="Mastercard" class="relative block h-4 w-6 shrink-0 overflow-hidden rounded-[1.2px] bg-[#01326f]">' +
        '<img src="../../../src/assets/illustrations/mastercard-flag-icon.svg" alt="" width="16.3802" height="10.0465" class="absolute top-[18.6%] left-[15.63%] block max-w-none" />' +
        "</span>"
      );
    }

    if (normalized === "visa") {
      if (size === "small") {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="6" viewBox="0 0 18 6" fill="none" aria-label="Visa" role="img"><path d="M9.30897 1.84396C9.2987 2.64735 10.0305 3.0957 10.5818 3.36224C11.1483 3.63576 11.3385 3.81113 11.3364 4.05569C11.332 4.43003 10.8845 4.59521 10.4656 4.60165C9.73488 4.61291 9.31005 4.4059 8.97224 4.24929L8.70902 5.47154C9.04791 5.62653 9.67543 5.76168 10.3262 5.76758C11.8536 5.76758 12.853 5.01943 12.8584 3.8594C12.8644 2.38724 10.8061 2.30572 10.8202 1.64767C10.8251 1.44816 11.0169 1.23525 11.4374 1.18108C11.6455 1.15373 12.2201 1.13282 12.8714 1.43047L13.127 0.24791C12.7768 0.121342 12.3266 0.000136286 11.7661 0.000136286C10.3283 0.000136286 9.31708 0.758474 9.30897 1.84396ZM15.5836 0.102034C15.3047 0.102034 15.0696 0.263463 14.9647 0.511237L12.7827 5.6807H14.3091L14.6129 4.84781H16.4781L16.6543 5.6807H17.9996L16.8257 0.102034H15.5836ZM15.7971 1.60906L16.2376 3.70387H15.0312L15.7971 1.60906ZM7.45831 0.102034L6.25517 5.6807H7.70964L8.91225 0.102034H7.45831ZM5.30659 0.102034L3.79266 3.89909L3.18028 0.670519C3.1084 0.310121 2.82463 0.102034 2.50953 0.102034H0.0345918L0 0.263999C0.508067 0.373406 1.08532 0.549851 1.43502 0.738631C1.64905 0.853937 1.71013 0.954762 1.7804 1.22881L2.9403 5.6807H4.47747L6.83404 0.102034H5.30659Z" fill="white"/></svg>';
      }
      var visaWidth = "24";
      var visaHeight = size === "small" ? "12" : "16";
      var visaId = nextSharedSvgId(
        size === "small" ? "visa-grad-mini-card" : "visa-grad-account-details",
      );
      return (
        '<svg width="' +
        visaWidth +
        '" height="' +
        visaHeight +
        '" viewBox="0 0 24 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Visa" role="img"><rect width="24" height="16" rx="1.2" fill="url(#' +
        visaId +
        ')" /><path d="M12.309 7.05313C12.2987 7.85651 13.0305 8.30487 13.5818 8.57141C14.1483 8.84493 14.3385 9.0203 14.3364 9.26485C14.3321 9.6392 13.8845 9.80438 13.4656 9.81081C12.7349 9.82208 12.3101 9.61506 11.9722 9.45846L11.709 10.6807C12.0479 10.8357 12.6754 10.9708 13.3262 10.9767C14.8536 10.9767 15.853 10.2286 15.8584 9.06857C15.8644 7.5964 13.8061 7.51489 13.8202 6.85684C13.8251 6.65733 14.0169 6.44442 14.4374 6.39025C14.6455 6.3629 15.2201 6.34198 15.8714 6.63963L16.127 5.45708C15.7768 5.33051 15.3266 5.2093 14.7661 5.2093C13.3283 5.2093 12.3171 5.96764 12.309 7.05313ZM18.5836 5.3112C18.3047 5.3112 18.0696 5.47263 17.9647 5.7204L15.7827 10.8899H17.3091L17.6129 10.057H19.4781L19.6543 10.8899H20.9996L19.8257 5.3112H18.5836ZM18.7971 6.81822L19.2376 8.91304H18.0312L18.7971 6.81822ZM10.4583 5.3112L9.25517 10.8899H10.7096L11.9122 5.3112H10.4583ZM8.3066 5.3112L6.79266 9.10825L6.18028 5.87969C6.1084 5.51929 5.82464 5.3112 5.50953 5.3112H3.03459L3 5.47317C3.50807 5.58257 4.08532 5.75902 4.43502 5.9478C4.64906 6.0631 4.71013 6.16393 4.7804 6.43798L5.9403 10.8899H7.47747L9.83404 5.3112H8.3066Z" fill="white" /><defs><linearGradient id="' +
        visaId +
        '" x1="10.7812" y1="16" x2="15.6708" y2="0.32624" gradientUnits="userSpaceOnUse"><stop stop-color="#222357" /><stop offset="1" stop-color="#254AA5" /></linearGradient></defs></svg>'
      );
    }

    return (
      '<span class="inline-flex w-fit items-center rounded-[4px] bg-white/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">' +
      escapeHtml(brand || "Card") +
      "</span>"
    );
  }

  function createMiniCardComponent(config) {
    var brand = config && config.brand;
    var last4 = escapeHtml((config && config.last4) || "0000");
    return (
      "" +
      '<div class="relative h-8 w-10 overflow-hidden rounded-[6px] bg-[linear-gradient(160deg,#060B18_0%,#111933_58%,#18224A_100%)] p-1 shadow-sm">' +
      '  <div class="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(96,165,250,0.18),_transparent_42%)]"></div>' +
      '  <div class="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,_rgba(59,130,246,0.12),_transparent_48%)]"></div>' +
      '  <div class="relative flex h-full flex-col">' +
      '    <div class="flex justify-end">' +
      getCardBrandLogoMarkup(brand, "small") +
      "</div>" +
      '    <div class="mt-auto flex items-end justify-end text-white">' +
      '      <span class="w-full self-end text-right font-mono text-[8px] font-medium leading-none tracking-[0.04em]">' +
      last4 +
      "</span>" +
      "    </div>" +
      "  </div>" +
      "</div>"
    );
  }

  function buildDescriptionListItem(label, value, options) {
    options = options || {};
    return (
      "" +
      '<div class="flex flex-col gap-1 self-stretch py-4">' +
      '<dt class="text-sm/6 font-medium text-gray-900 dark:text-gray-100">' +
      escapeHtml(label) +
      "</dt>" +
      '<dd class="text-sm/6 font-normal text-gray-700 dark:text-gray-300' +
      (options.multiline ? " whitespace-pre-line" : "") +
      '">' +
      value +
      "</dd>" +
      "</div>"
    );
  }

  function buildCardDetailBody(card) {
    var fullCardNumber = formatCardNumber(card.fullNumber);
    var idSuffix = toDomIdSuffix(card.id);
    var numberCopyId = "pp-card-detail-number-" + idSuffix;
    var expiryCopyId = "pp-card-detail-expiry-" + idSuffix;
    var cvcCopyId = "pp-card-detail-cvc-" + idSuffix;
    var copyIcon =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4 shrink-0 text-gray-400 dark:text-gray-500"><path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" /><path d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z" /></svg>';
    return (
      "" +
      '<div class="flex flex-col items-start gap-2 self-stretch rounded-md bg-gray-50 px-4 py-3 dark:bg-white/5">' +
      '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Cardholder Name</span><span class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
      escapeHtml(card.holderName || "--") +
      "</span></div>" +
      '<div class="grid grid-cols-2 gap-4 self-stretch items-start"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Cardholder Address</span><span class="whitespace-pre-line text-sm font-normal text-gray-700 dark:text-gray-300">' +
      escapeHtml(card.billingAddress || "--") +
      "</span></div>" +
      '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Type</span><span class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
      getCardBrandLogoMarkup(card.brand, "medium") +
      "</span></div>" +
      '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Card Number</span><button type="button" data-copy-id="' +
      numberCopyId +
      '" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 transition-colors hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-white/20 cursor-pointer"><span id="' +
      numberCopyId +
      '" class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
      escapeHtml(fullCardNumber || "--") +
      "</span>" +
      copyIcon +
      "</button></div>" +
      '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Valid Thru</span><button type="button" data-copy-id="' +
      expiryCopyId +
      '" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 transition-colors hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-white/20 cursor-pointer"><span id="' +
      expiryCopyId +
      '" class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
      escapeHtml(card.expiration || "--") +
      "</span>" +
      copyIcon +
      "</button></div>" +
      '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">' +
      window.CardNetwork.codeLabel(card.brand || fullCardNumber, "2") +
      '</span><button type="button" data-copy-id="' +
      cvcCopyId +
      '" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 transition-colors hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-white/20 cursor-pointer"><span id="' +
      cvcCopyId +
      '" class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
      escapeHtml(card.cvc2 || "--") +
      "</span>" +
      copyIcon +
      "</button></div>" +
      "</div>"
    );
  }

  function createCardAccountRow(card, options) {
    options = options || {};
    var name = card.vendorName || card.holderName || "Card";
    return createAccountDetailsComponent({
      id: card.id,
      expandable: false,
      mediaHtml: getCardBrandLogoMarkup(card.brand, "medium"),
      mediaClass:
        "flex size-[34px] shrink-0 items-center justify-center self-start rounded-full",
      title: card.last4 ? name + " •••• " + card.last4 : name,
      subtitle: card.expiration ? "Expiration " + card.expiration : "",
      actionsHtml: options.actionsHtml || "",
      afterRender: options.afterRender,
    });
  }

  function createAccountDetailsComponent(config) {
    var row = document.createElement("div");
    row.className =
      "flex flex-col self-stretch rounded-lg bg-gray-50 dark:bg-white/5";
    if (config && config.id)
      row.setAttribute("data-account-details-id", config.id);
    var expandable = !config || config.expandable !== false;
    row.innerHTML =
      '<div data-method-header class="flex items-center justify-between gap-' +
      (expandable ? "3" : "6") +
      ' rounded-lg p-3">' +
      '<div data-method-click-target class="flex min-w-0 grow items-center gap-3">' +
      buildExpandableHeader({
        expandable: expandable,
        mediaHtml: config.mediaHtml || "",
        mediaClass: config.mediaClass || "",
        iconHtml: config.iconHtml || "",
        title: escapeHtml(config.title || "") + (config.titleSuffixHtml || ""),
        subtitle: escapeHtml(config.subtitle || ""),
        actionsHtml: config.actionsHtml || "",
      }) +
      "</div>" +
      "</div>" +
      (expandable
        ? '<div data-method-body class="hidden ' +
          (config.bodyClass != null ? config.bodyClass : "px-3 pb-3") +
          '">' +
          '<div class="min-w-0">' +
          (config.bodyHtml || "") +
          "</div>" +
          "</div>"
        : "");
    attachAccordionBehavior(row);
    attachCopyBehavior(row);
    if (typeof config.afterRender === "function") config.afterRender(row);
    return row;
  }

  function buildExpandableHeader(config) {
    var mediaHtml = config.mediaHtml || config.iconHtml || "";
    var mediaClass =
      config.mediaClass || "flex size-10 items-center justify-center";
    var expandable = config.expandable !== false;
    return (
      "" +
      '<div class="grid min-w-0 grow ' +
      (expandable
        ? "grid-cols-[auto_auto_minmax(0,1fr)]"
        : "grid-cols-[auto_minmax(0,1fr)]") +
      ' items-center gap-3">' +
      (expandable
        ? '  <button type="button" data-method-toggle class="shrink-0 rounded-md p-1 text-gray-400 transition-colors hover:bg-gray-200 hover:text-gray-600 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300" aria-expanded="false">' +
          createChevronIcon() +
          "  </button>"
        : "") +
      '  <div class="' +
      mediaClass +
      '">' +
      mediaHtml +
      "</div>" +
      '  <div class="flex min-w-0 flex-col gap-1">' +
      '    <span class="text-sm font-semibold text-gray-900 dark:text-gray-100">' +
      config.title +
      "</span>" +
      '    <span class="text-sm font-normal text-gray-500 dark:text-gray-400">' +
      config.subtitle +
      "</span>" +
      "  </div>" +
      "</div>" +
      '<div class="ml-auto shrink-0" data-method-actions>' +
      config.actionsHtml +
      "</div>"
    );
  }

  function attachAccordionBehavior(row) {
    var toggleBtn = row.querySelector("[data-method-toggle]");
    var body = row.querySelector("[data-method-body]");
    var header = row.querySelector("[data-method-header]");
    if (!toggleBtn || !body || !header) return;

    function setOpen(open) {
      body.classList.toggle("hidden", !open);
      header.classList.toggle("bg-gray-100", open);
      header.classList.toggle("dark:bg-white/10", open);
      toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
      var icon = toggleBtn.querySelector("svg");
      if (icon) icon.classList.toggle("rotate-90", open);
    }

    toggleBtn.addEventListener("click", function () {
      setOpen(toggleBtn.getAttribute("aria-expanded") !== "true");
    });

    var headerClickTarget = row.querySelector("[data-method-click-target]");
    if (headerClickTarget) {
      headerClickTarget.addEventListener("click", function (event) {
        if (event.target.closest("[data-method-actions]")) return;
        if (event.target.closest("[data-method-toggle]")) return;
        setOpen(toggleBtn.getAttribute("aria-expanded") !== "true");
      });
    }

    setOpen(false);
  }

  function attachRevealBehavior(row, account) {
    var btn = row.querySelector("[data-bank-reveal-btn]");
    if (!btn) return;
    var acctEl = row.querySelector("[data-bank-account-value]");
    var routingEl = row.querySelector("[data-bank-routing-value]");
    if (!acctEl || !routingEl) return;
    var revealIcon = btn.querySelector('[data-icon="reveal"]');
    var hideIcon = btn.querySelector('[data-icon="hide"]');
    var revealText = btn.querySelector("[data-reveal-text]");
    var accountCopyBtn = row.querySelector("[data-bank-account-copy]");
    var routingCopyBtn = row.querySelector("[data-bank-routing-copy]");
    var maskedAccount = escapeHtml(
      account.maskedAccount || "••••" + (account.last4 || ""),
    );
    var maskedRouting = escapeHtml(
      account.maskedRouting || maskRouting(account.routing || ""),
    );
    var revealedAccount = escapeHtml(
      account.accountNumber || String(account.last4 || ""),
    );
    var revealedRouting = escapeHtml(account.routing || "");

    function setCopyVisible(copyBtn, visible) {
      if (!copyBtn) return;
      copyBtn.setAttribute("data-copy-enabled", visible ? "true" : "false");
      copyBtn.classList.toggle("pointer-events-none", !visible);
      copyBtn.classList.toggle("hover:bg-gray-200", visible);
      copyBtn.classList.toggle("dark:hover:bg-white/20", visible);
      var icon = copyBtn.querySelector("[data-copy-icon]");
      if (icon) icon.classList.toggle("hidden", !visible);
    }

    function setRevealed(revealed) {
      acctEl.textContent = revealed ? revealedAccount : maskedAccount;
      routingEl.textContent = revealed ? revealedRouting : maskedRouting;
      if (revealIcon) revealIcon.classList.toggle("hidden", revealed);
      if (hideIcon) hideIcon.classList.toggle("hidden", !revealed);
      if (revealText)
        revealText.textContent = revealed ? "Hide Details" : "Reveal Details";
      btn.setAttribute("data-revealed", revealed ? "true" : "false");
      setCopyVisible(accountCopyBtn, revealed);
      setCopyVisible(routingCopyBtn, revealed);
    }

    btn.addEventListener("click", function () {
      setRevealed(btn.getAttribute("data-revealed") !== "true");
    });

    setRevealed(false);
  }

  function attachCopyBehavior(row) {
    row.querySelectorAll("[data-copy-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (btn.getAttribute("data-copy-enabled") === "false") return;
        var valueEl = row.querySelector("#" + btn.getAttribute("data-copy-id"));
        if (!valueEl) return;
        var text = String(valueEl.textContent || "").trim();
        if (!text || text === "--") return;
        if (window.copyTextWithFeedback) {
          window.copyTextWithFeedback(text, btn);
          return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(function () {});
        }
      });
    });
  }

  var BANK_VALIDATION_STATES = {
    verified: {
      label: "Verified account",
      tipPosition: "top",
      iconClass: "text-emerald-500",
      path: "M8 14.4C11.5346 14.4 14.4 11.5346 14.4 8C14.4 4.46538 11.5346 1.6 8 1.6C4.46538 1.6 1.6 4.46538 1.6 8C1.6 11.5346 4.46538 14.4 8 14.4ZM11.0852 6.5529C11.2801 6.28491 11.2209 5.90966 10.9529 5.71476C10.6849 5.51986 10.3097 5.57911 10.1148 5.8471L7.32776 9.67923L5.82426 8.17574C5.58995 7.94142 5.21005 7.94142 4.97574 8.17574C4.74142 8.41005 4.74142 8.78995 4.97574 9.02426L6.97574 11.0243C7.09982 11.1483 7.27199 11.2119 7.44693 11.1982C7.62187 11.1844 7.78203 11.0948 7.88524 10.9529L11.0852 6.5529Z",
    },
    locked: {
      label:
        "Payment method unavailable, exceeded maximum number of validation attempts.",
      tipPosition: "top",
      iconClass: "text-amber-500",
      path: "M6.7876 1.996C7.32646 1.06266 8.67361 1.06266 9.21247 1.996L14.2354 10.696C14.7743 11.6293 14.1007 12.796 13.023 12.796H2.97709C1.89937 12.796 1.22579 11.6293 1.76465 10.696L6.7876 1.996ZM8 4C8.33137 4 8.6 4.26863 8.6 4.6V7.4C8.6 7.73137 8.33137 8 8 8C7.66863 8 7.4 7.73137 7.4 7.4L7.4 4.6C7.4 4.26863 7.66863 4 8 4ZM8 11.2C8.44183 11.2 8.8 10.8418 8.8 10.4C8.8 9.95817 8.44183 9.6 8 9.6C7.55817 9.6 7.2 9.95817 7.2 10.4C7.2 10.8418 7.55817 11.2 8 11.2Z",
    },
    unverified: {
      label: "This account has not been yet verified.",
      tipPosition: "top",
      iconClass: "text-gray-400",
      path: "M8 14.4C11.5346 14.4 14.4 11.5346 14.4 8C14.4 4.46538 11.5346 1.6 8 1.6C4.46538 1.6 1.6 4.46538 1.6 8C1.6 11.5346 4.46538 14.4 8 14.4ZM6.62426 5.77574C6.38995 5.54142 6.01005 5.54142 5.77574 5.77574C5.54142 6.01005 5.54142 6.38995 5.77574 6.62426L7.15147 8L5.77574 9.37574C5.54142 9.61005 5.54142 9.98995 5.77574 10.2243C6.01005 10.4586 6.38995 10.4586 6.62426 10.2243L8 8.84853L9.37574 10.2243C9.61005 10.4586 9.98995 10.4586 10.2243 10.2243C10.4586 9.98995 10.4586 9.61005 10.2243 9.37574L8.84853 8L10.2243 6.62426C10.4586 6.38995 10.4586 6.01005 10.2243 5.77574C9.98995 5.54142 9.61005 5.54142 9.37574 5.77574L8 7.15147L6.62426 5.77574Z",
    },
  };

  // Same icon without the tooltip, for places inside a button (the selected value of a
  // payment-method select, TCDM-5300): not focusable, the label is read by screen readers.
  function buildBankValidationMark(status) {
    var state = BANK_VALIDATION_STATES[status];
    if (!state) return "";
    return (
      '<span data-bank-validation-mark="' + status + '" role="img" aria-label="' + state.label + '" class="inline-flex shrink-0">' +
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 ' + state.iconClass + '">' +
      '<path fill-rule="evenodd" clip-rule="evenodd" d="' + state.path + '" /></svg></span>'
    );
  }

  // Validation-attempt indicator shown next to a bank account's name
  // (Consumer Portal data only — accounts without validationStatus get none).
  function buildBankValidationIcon(status) {
    var state = BANK_VALIDATION_STATES[status];
    if (!state) return "";
    var below = state.tipPosition === "bottom";
    return (
      '<span data-bank-validation="' +
      status +
      '" tabindex="0" role="img" aria-label="' +
      state.label +
      '" class="group/vtip relative ml-1 inline-flex align-middle outline-none">' +
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 ' +
      state.iconClass +
      '"><path fill-rule="evenodd" clip-rule="evenodd" d="' +
      state.path +
      '" /></svg>' +
      '<span role="tooltip" data-vtip class="pointer-events-none absolute left-1/2 z-30 hidden w-max max-w-[min(343px,calc(100vw-2rem))] -translate-x-1/2 rounded-lg bg-gray-900 p-3 text-left text-sm/5 font-normal whitespace-normal text-gray-100 drop-shadow-[0_1px_1px_rgba(0,0,0,0.05)] group-hover/vtip:block group-focus-visible/vtip:block dark:bg-gray-950 dark:ring-1 dark:ring-white/10 ' +
      (below ? "top-full mt-2.5" : "bottom-full mb-2.5") +
      '">' +
      '<span aria-hidden="true" data-vtip-arrow class="absolute left-1/2 size-2.5 -translate-x-1/2 rotate-45 bg-gray-900 dark:bg-gray-950 ' +
      (below ? "-top-1" : "-bottom-1") +
      '"></span>' +
      '<span class="relative flex items-start gap-2">' +
      (status === "verified"
        ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-emerald-500"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 18C14.4183 18 18 14.4183 18 10C18 5.58172 14.4183 2 10 2C5.58172 2 2 5.58172 2 10C2 14.4183 5.58172 18 10 18ZM13.8566 8.19113C14.1002 7.85614 14.0261 7.38708 13.6911 7.14345C13.3561 6.89982 12.8871 6.97388 12.6434 7.30887L9.15969 12.099L7.28033 10.2197C6.98744 9.92678 6.51256 9.92678 6.21967 10.2197C5.92678 10.5126 5.92678 10.9874 6.21967 11.2803L8.71967 13.7803C8.87477 13.9354 9.08999 14.0149 9.30867 13.9977C9.52734 13.9805 9.72754 13.8685 9.85655 13.6911L13.8566 8.19113Z' +
          
          '" /></svg>'
        : "") +
      '<span class="whitespace-normal">' +
      state.label +
      "</span></span></span></span>"
    );
  }

  var BANK_VALIDATION_ASSETS = "../../../src/assets/bank-validation/";

  // Detail-level validation UI (ticks, warnings, last validation, fraud score)
  // only applies to Consumer Portal accounts that carry a validationStatus.
  function bankValidationIcon(file) {
    return (
      '<img data-bank-validation-icon src="' +
      BANK_VALIDATION_ASSETS +
      file +
      '" alt="" aria-hidden="true" class="size-5 shrink-0" />'
    );
  }

  function buildBankFraudSection(account) {
    var score = account.fraudScore;
    if (score == null || isNaN(score)) return "";
    // 7-10 green, 4-6 yellow, 0-3 red.
    var tier = score >= 7 ? "good" : score >= 4 ? "medium" : "bad";
    var badgeClass = {
      good: "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400",
      medium:
        "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-400",
      bad: "border-red-200 bg-red-100 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400",
    }[tier];
    var shield = {
      good: "shield-check.svg",
      medium: "shield-exclamation-yellow.svg",
      bad: "shield-exclamation.svg",
    }[tier];
    return (
      '<div data-bank-fraud class="flex flex-col items-start gap-2 self-stretch pt-4">' +
      '<div class="grid grid-cols-2 gap-4 self-stretch items-center"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Fraud Score</span>' +
      '<span data-bank-fraud-score class="inline-flex w-fit items-center gap-0.5 rounded py-0.5 pr-1 pl-2 text-xs/4 font-medium border ' +
      badgeClass +
      '">' +
      escapeHtml(score) +
      "/10" +
      '<img src="' +
      BANK_VALIDATION_ASSETS +
      shield +
      '" alt="" aria-hidden="true" class="size-3.5 shrink-0" /></span></div>' +
      '<div class="h-px self-stretch bg-gray-200 dark:bg-white/10"></div>' +
      (account.lastFraudScoreDate
        ? '<p class="text-xs text-gray-500 dark:text-gray-400">Last fraud score: <span class="font-semibold">' +
          escapeHtml(account.lastFraudScoreDate) +
          "</span></p>"
        : "") +
      "</div>"
    );
  }

  function buildBankRevealButton(inline) {
    return (
      '<button type="button" data-bank-reveal-btn data-revealed="false" class="inline-flex w-fit items-center gap-' +
      (inline ? "1" : "2") +
      " rounded-md " +
      (inline
        ? "p-1 text-xs"
        : "self-start px-2.5 py-1.5 text-sm") +
      ' font-semibold text-blue-600 hover:bg-blue-600/10 dark:bg-blue-600/10 dark:text-blue-400 dark:hover:bg-blue-600/20 cursor-pointer">' +
      createRevealIcons() +
      "<span data-reveal-text>Reveal Details</span>" +
      "</button>"
    );
  }

  // "Last account validation" with Reveal Details in line, in the same
  // two-column grid as the rows above it.
  function buildBankValidationFooter(account) {
    return (
      '<div data-bank-last-validation class="flex flex-col gap-2 self-stretch pt-1">' +
      '<div class="h-px self-stretch bg-gray-200 dark:bg-white/10"></div>' +
      '<div class="grid grid-cols-2 items-center gap-4 self-stretch">' +
      '<p class="text-xs text-gray-500 dark:text-gray-400"><span class="font-medium">Last account validation: </span><span class="font-semibold">' +
      escapeHtml(account.lastValidationDate) +
      "</span></p>" +
      buildBankRevealButton(true) +
      "</div></div>"
    );
  }

  function createBankAccountRow(account) {
    var detailed =
      account.validationStatus === "verified" ||
      account.validationStatus === "locked";
    var locked = account.validationStatus === "locked";
    // Reveal Details sits beside the validation date when there is one.
    var inlineReveal = detailed && !!account.lastValidationDate;
    if (locked) {
      // A locked account can't be validated: its numbers show as "---" with a warning.
      account = Object.assign({}, account, {
        maskedAccount: "---",
        maskedRouting: "---",
      });
    }
    var tick = detailed ? bankValidationIcon("check.svg") : "";
    var numberTick = detailed
      ? bankValidationIcon(locked ? "exclamation-triangle.svg" : "check.svg")
      : "";
    var numberLabelClass = locked
      ? "text-amber-600 dark:text-amber-400"
      : "text-gray-900 dark:text-gray-100";
    var accountCopyId = "pp-bank-detail-copy-account-" + escapeHtml(account.id);
    var routingCopyId = "pp-bank-detail-copy-routing-" + escapeHtml(account.id);
    return createAccountDetailsComponent({
      id: account.id,
      iconHtml:
        '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 18 18" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.7075 1.86718C8.8929 1.77767 9.10901 1.77767 9.29441 1.86718L15.8194 5.01718C16.1552 5.17925 16.2959 5.58279 16.1339 5.9185C15.9827 6.23168 15.6213 6.37521 15.301 6.26151V14.85H15.526C15.8988 14.85 16.201 15.1523 16.201 15.525C16.201 15.8978 15.8988 16.2 15.526 16.2H2.47594C2.10314 16.2 1.80094 15.8978 1.80094 15.525C1.80094 15.1523 2.10314 14.85 2.47594 14.85H2.70094V6.26151C2.38057 6.37521 2.01925 6.23168 1.86806 5.9185C1.70599 5.58279 1.84676 5.17925 2.18248 5.01718L8.7075 1.86718ZM9.90081 5.40005C9.90081 5.89711 9.49786 6.30005 9.0008 6.30005C8.50375 6.30005 8.1008 5.89711 8.1008 5.40005C8.1008 4.90299 8.50375 4.50005 9.0008 4.50005C9.49786 4.50005 9.90081 4.90299 9.90081 5.40005ZM6.7508 8.77505C6.7508 8.40226 6.44859 8.10005 6.07579 8.10005C5.703 8.10005 5.40079 8.40226 5.40079 8.77505V13.725C5.40079 14.0978 5.703 14.4 6.07579 14.4C6.44859 14.4 6.7508 14.0978 6.7508 13.725V8.77505ZM9.6758 8.77505C9.6758 8.40226 9.3736 8.10005 9.0008 8.10005C8.62801 8.10005 8.3258 8.40226 8.3258 8.77505V13.725C8.3258 14.0978 8.62801 14.4 9.0008 14.4C9.3736 14.4 9.6758 14.0978 9.6758 13.725V8.77505ZM12.6008 8.77505C12.6008 8.40226 12.2986 8.10005 11.9258 8.10005C11.553 8.10005 11.2508 8.40226 11.2508 8.77505V13.725C11.2508 14.0978 11.553 14.4 11.9258 14.4C12.2986 14.4 12.6008 14.0978 12.6008 13.725V8.77505Z" fill="#6B7280"/></svg>',
      mediaClass:
        "flex size-10 shrink-0 items-center justify-center rounded-lg bg-gray-200 dark:bg-white/10",
      title: account.displayName || account.name,
      titleSuffixHtml: buildBankValidationIcon(account.validationStatus),
      subtitle: "••••" + escapeHtml(account.last4),
      actionsHtml: buildAccountActionMenu("bank", account.id),
      // No wrapper padding: the body's own px-4 puts its content 16px from the row edge.
      bodyClass: "",
      bodyHtml:
        '<div class="flex flex-col items-start gap-2 self-stretch rounded-md bg-gray-50 p-4 dark:bg-white/5">' +
        '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Bank</span><span class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
        escapeHtml(account.bankName || account.displayName || "--") +
        "</span></div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Name on Account</span><div class="flex items-center gap-2.5"><span class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
        escapeHtml(account.accountHolderName || account.name) +
        "</span>" +
        tick +
        "</div></div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium ' +
        numberLabelClass +
        '">Account Number</span><div class="flex items-center gap-2"><button type="button" data-bank-account-copy data-copy-id="' +
        accountCopyId +
        '" data-copy-enabled="false" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 dark:text-gray-300 pointer-events-none"><span id="' +
        accountCopyId +
        '" data-bank-account-value class="text-sm font-normal text-gray-700 dark:text-gray-300"></span><span data-copy-icon class="hidden"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4 shrink-0 text-gray-400 dark:text-gray-500"><path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" /><path d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z" /></svg></span></button>' +
        numberTick +
        '</div></div>' +
        '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium ' +
        numberLabelClass +
        '">Routing Number</span><div class="flex items-center gap-2"><button type="button" data-bank-routing-copy data-copy-id="' +
        routingCopyId +
        '" data-copy-enabled="false" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 dark:text-gray-300 pointer-events-none"><span id="' +
        routingCopyId +
        '" data-bank-routing-value class="text-sm font-normal text-gray-700 dark:text-gray-300"></span><span data-copy-icon class="hidden"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4 shrink-0 text-gray-400 dark:text-gray-500"><path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" /><path d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z" /></svg></span></button>' +
        numberTick +
        '</div></div>' +
        '<div class="grid grid-cols-2 gap-4 self-stretch items-start"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Address</span><div class="flex flex-col items-start gap-1.5">' +
        (account.address
          ? '<span class="whitespace-pre-line text-sm font-normal text-gray-700 dark:text-gray-300">' +
            escapeHtml(account.address) +
            "</span>"
          : '<span class="text-sm font-normal text-gray-700 dark:text-gray-300">--</span>') +
        (inlineReveal ? "" : buildBankRevealButton(false)) +
        "</div></div>" +
        (detailed
          ? (inlineReveal ? buildBankValidationFooter(account) : "") +
            buildBankFraudSection(account)
          : "") +
        "</div>",
      afterRender: function (row) {
        row.setAttribute("data-bank-account-id", account.id);
        attachRevealBehavior(row, account);
      },
    });
  }

  function createCheckAddressRow(address) {
    var row = document.createElement("div");
    row.className =
      "flex flex-col self-stretch rounded-lg bg-gray-50 dark:bg-white/5";
    row.setAttribute("data-check-address-id", address.id);
    var addressCopyId =
      "pp-check-detail-copy-address-" + escapeHtml(address.id);
    row.innerHTML =
      '<div data-method-header class="flex items-center justify-between gap-3 rounded-lg p-3">' +
      '<div data-method-click-target class="flex min-w-0 grow items-center gap-3">' +
      buildExpandableHeader({
        iconHtml:
          '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M16.25 2C16.6642 2 17 2.33579 17 2.75C17 3.16421 16.6642 3.5 16.25 3.5H16V16.5H16.25C16.6642 16.5 17 16.8358 17 17.25C17 17.6642 16.6642 18 16.25 18H12.75C12.3358 18 12 17.6642 12 17.25V14.75C12 14.3358 11.6642 14 11.25 14H8.75C8.33579 14 8 14.3358 8 14.75V17.25C8 17.6642 7.66421 18 7.25 18H3.75C3.33579 18 3 17.6642 3 17.25C3 16.8358 3.33579 16.5 3.75 16.5H4V3.5H3.75C3.33579 3.5 3 3.16421 3 2.75C3 2.33579 3.33579 2 3.75 2H16.25ZM7.5 9C7.22386 9 7 9.22386 7 9.5V10.5C7 10.7761 7.22386 11 7.5 11H8.5C8.77614 11 9 10.7761 9 10.5V9.5C9 9.22386 8.77614 9 8.5 9H7.5ZM11.5 9C11.2239 9 11 9.22386 11 9.5V10.5C11 10.7761 11.2239 11 11.5 11H12.5C12.7761 11 13 10.7761 13 10.5V9.5C13 9.22386 12.7761 9 12.5 9H11.5ZM7.5 5C7.22386 5 7 5.22386 7 5.5V6.5C7 6.77614 7.22386 7 7.5 7H8.5C8.77614 7 9 6.77614 9 6.5V5.5C9 5.22386 8.77614 5 8.5 5H7.5ZM11.5 5C11.2239 5 11 5.22386 11 5.5V6.5C11 6.77614 11.2239 7 11.5 7H12.5C12.7761 7 13 6.77614 13 6.5V5.5C13 5.22386 12.7761 5 12.5 5H11.5Z" fill="#6B7280"/></svg>',
        mediaClass:
          "flex size-10 shrink-0 items-center justify-center rounded-lg bg-gray-200 dark:bg-white/10",
        title: escapeHtml(address.displayName),
        subtitle: escapeHtml(address.summary),
        actionsHtml: buildAccountActionMenu("check", address.id),
      }) +
      "</div>" +
      "</div>" +
      '<div data-method-body class="hidden px-3 pb-3">' +
      '<div class="min-w-0">' +
      '<div class="flex flex-col items-start gap-2 self-stretch rounded-md bg-gray-50 px-4 py-3 dark:bg-white/5">' +
      '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Recipient Name</span><span class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
      escapeHtml(address.name) +
      "</span></div>" +
      '<div class="grid grid-cols-2 gap-4 self-stretch items-start"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Mailing Address</span><button type="button" data-copy-id="' +
      addressCopyId +
      '" class="copy-btn -ml-1 inline-flex w-fit items-start gap-1.5 rounded-md px-1.5 py-0.5 text-left text-gray-700 transition-colors hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-white/20 cursor-pointer"><span id="' +
      addressCopyId +
      '" class="whitespace-pre-line text-sm font-normal">' +
      escapeHtml(address.address) +
      '</span><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="mt-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-500"><path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" /><path d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z" /></svg></button></div>' +
      "</div>" +
      "</div>" +
      "</div>";
    attachAccordionBehavior(row);
    attachCopyBehavior(row);
    return row;
  }

  // A validation tooltip near the screen edge (phones) is shifted back in;
  // its arrow stays over the icon.
  function fitValidationTip(event) {
    var host = event.target && event.target.closest && event.target.closest("[data-bank-validation]");
    if (!host) return;
    var tip = host.querySelector("[data-vtip]");
    var arrow = host.querySelector("[data-vtip-arrow]");
    if (!tip) return;
    tip.style.marginLeft = "";
    if (arrow) arrow.style.marginLeft = "";
    requestAnimationFrame(function () {
      var r = tip.getBoundingClientRect();
      if (!r.width) return;
      var edge = 16;
      var shift = 0;
      if (r.right > window.innerWidth - edge) shift = window.innerWidth - edge - r.right;
      if (r.left + shift < edge) shift = edge - r.left;
      if (shift) {
        tip.style.marginLeft = shift + "px";
        if (arrow) arrow.style.marginLeft = -shift + "px";
      }
    });
  }
  if (!window.__ppVtipFit) {
    window.__ppVtipFit = true;
    document.addEventListener("mouseover", fitValidationTip);
    document.addEventListener("focusin", fitValidationTip);
  }

  window.PPComponents = Object.assign({}, window.PPComponents || {}, {
    buildAccountActionMenu: buildAccountActionMenu,
    buildBankValidationIcon: buildBankValidationIcon,
    buildBankValidationMark: buildBankValidationMark,
    buildDescriptionListItem: buildDescriptionListItem,
    createMiniCardComponent: createMiniCardComponent,
    createAccountDetailsComponent: createAccountDetailsComponent,
    createCardAccountRow: createCardAccountRow,
    createBankAccountRow: createBankAccountRow,
    createCheckAddressRow: createCheckAddressRow,
    getCardBrandLogoMarkup: getCardBrandLogoMarkup,
  });
})();
