/* Shared behavior used by the current KRAEM pages. */
jQuery(function ($) {
  function updateHeader() { $('#hd').toggleClass('on', $(window).scrollTop() > 0); }
  $(window).on('scroll', updateHeader);
  updateHeader();

  $('#gnb_1dul > li').on('mouseenter focusin', function () {
    $(this).addClass('gnb_1dli_over gnb_1dli_on').siblings().removeClass('gnb_1dli_over gnb_1dli_on');
  }).on('mouseleave', function () { $(this).removeClass('gnb_1dli_over gnb_1dli_on'); });

  function closeMenu() {
    $('.btnMenuClose').remove();
    $('#total_m_lay').stop().animate({ right: '-100%' }, 100, 'easeOutExpo');
    $('#wrapper').removeClass('wra_box');
    $('.fix_bg').hide();
  }
  $('.btnMenu').on('click', function () {
    $('.fix_bg').show();
    $('#total_m_lay').stop().show().animate({ right: '0' }, 200, 'easeOutExpo');
    $('#wrapper').addClass('wra_box');
    if (!$('.btnMenuClose').length) $('#total_m_lay').after('<button type="button" class="btnMenuClose" aria-label="메뉴 닫기"><span></span><span></span><span></span></button>');
  });
  $(document).on('click', '.fix_bg, .btnMenuClose, #total_m_lay .btnClose', closeMenu);
  $(document).on('keydown', function (event) { if (event.key === 'Escape') closeMenu(); });
  $('.total_m .has-sub > button').on('click', function () {
    var item = $(this).parent();
    var opening = !item.hasClass('open');
    item.siblings().removeClass('open').children('ul').stop().slideUp('fast');
    item.toggleClass('open', opening).children('ul').stop()[opening ? 'slideDown' : 'slideUp']('fast');
    $(this).attr('aria-expanded', String(opening));
  });

  $('#bo_v_atc img').removeAttr('height').css({ maxWidth: '100%', height: 'auto' });
  $('a.view_image').attr({ target: '_blank', rel: 'noopener' });
  function updateCount() {
    var counter = document.getElementById('char_count');
    var field = document.getElementById('wr_content');
    if (counter && field) counter.textContent = new TextEncoder().encode(field.value).length;
  }
  $('#wr_content').on('input', updateCount);
  updateCount();
  if (window.AOS) {
    // Page callbacks must reveal their first tab before AOS measures element positions.
    window.requestAnimationFrame(function () {
      AOS.init({ once: !document.querySelector('#content.core') });
    });
  }
});
