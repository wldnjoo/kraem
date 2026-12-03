// main visual swiper
$(function () {

  var $pagination = $('#visual_wrap .swiper-pagination');

  // Swiper 실행 전에 버튼을 2개만 생성
  $pagination.html(
    '<span class="swiper-pagination-bullet swiper-pagination-bullet-active"></span>' +
    '<span class="swiper-pagination-bullet"></span>'
  );

  var visualSwiper = new Swiper('#visual_wrap', {
    loop: true,
    speed: 1000,
    effect: 'fade',
    navigation: { nextEl: '#visual_wrap .swiper-button-next', prevEl: '#visual_wrap .swiper-button-prev' },

    fadeEffect: {
      crossFade: true
    },

    autoplay: {
      delay: 4000,
      disableOnInteraction: false
    },

    observer: true,
    observeParents: true,

    on: {
      slideChange: function () {
        var realIndex = this.realIndex;

        $('#visual_wrap .swiper-pagination-bullet')
          .removeClass('swiper-pagination-bullet-active')
          .eq(realIndex)
          .addClass('swiper-pagination-bullet-active');
      }
    }
  });

  // 버튼 클릭
  $('#visual_wrap').on('click', '.swiper-pagination-bullet', function () {
    var index = $(this).index();

    visualSwiper.slideToLoop(index);
  });

});

//main01 active
$(function() {
  $('.rnd li').eq(0).addClass('active');
  $('.rnd li').on('click', function() {
    $(this).addClass('active').siblings().removeClass('active');
  });
  $('.rnd li .btn-more').on('click', function(e) {
    e.stopPropagation();
  });
});

//main01 swiper
$(function () {
  var isSyncing = false;

  var productTextSwiper = new Swiper('.product_text_swiper', {
    direction: 'vertical',
    slidesPerView: 1,
    speed: 700,
    loop: true,
    allowTouchMove: false,
    effect: 'slide',
    observer: true,
    observeParents: true
  });

  var productVisualSwiper = new Swiper('.product_visual_swiper', {
    direction: 'vertical',

    
    slidesPerView: 'auto',
    centeredSlides: true,
    spaceBetween: 15,

    loop: true,
    speed: 700,

    autoplay: {
      delay: 2600,
      disableOnInteraction: false
    },

    navigation: {
      prevEl: '.product_prev',
      nextEl: '.product_next'
    },

    allowTouchMove: true,
    simulateTouch: true,
    mousewheel: false,

    observer: true,
    observeParents: true,
    resizeObserver: true,

    breakpoints: {

      
      0: {
        slidesPerView: 1,
        centeredSlides: false,
        spaceBetween: 0,

        allowTouchMove: false,
        simulateTouch: false,
        touchRatio: 0
      },

      
      491: {
        slidesPerView: 1,
        centeredSlides: false,
        spaceBetween: 0,

        allowTouchMove: true,
        simulateTouch: true,
        touchRatio: 1
      },

      
      1081: {
        slidesPerView: 'auto',
        centeredSlides: true,
        spaceBetween: 15,

        allowTouchMove: true,
        simulateTouch: true,
        touchRatio: 1
      }
    },

    on: {
      init: function () {
        productVisualChange(this);
      },

      slideChangeTransitionStart: function () {
        productVisualChange(this);
      },

      resize: function () {
        this.update();
        productVisualChange(this);
      }
    }
  });

  function productVisualChange(swiper) {
    if (isSyncing) return;

    isSyncing = true;

    var activeIndex = swiper.realIndex;

    $('.product_visual_item').removeClass('on');

    $(swiper.slides[swiper.activeIndex])
      .find('.product_visual_item')
      .addClass('on');

    productTextSwiper.slideToLoop(activeIndex, 700);

    isSyncing = false;
  }

  $(window).on('resize orientationchange', function () {
    productTextSwiper.update();
    productVisualSwiper.update();
    productVisualChange(productVisualSwiper);
  });
});

  //뉴스 스와이퍼
  var swiper = new Swiper('.news', {
    slidesPerView: 3,
    spaceBetween: 60,
    loop: true,
    autoplay: {
      delay: 3000,
      disableOnInteraction: false,
    },
    breakpoints: {
      0: {
        slidesPerView: 1,
        spaceBetween: 20
      },
      490: {
        slidesPerView: 1.2,
        spaceBetween: 20
      },
      790: {
        slidesPerView: 2,
        spaceBetween: 30
      },
      1080: {
        slidesPerView: 3,
        spaceBetween: 40
      },
      1680: {
        slidesPerView: 3,
        spaceBetween: 60
      }
    }
  });
