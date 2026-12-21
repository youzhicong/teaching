package org.dromara.system.controller.system;

import cn.dev33.satoken.annotation.SaCheckPermission;
import cn.dev33.satoken.annotation.SaIgnore;
import lombok.RequiredArgsConstructor;
import org.dromara.common.core.domain.PageResult;
import org.dromara.common.core.domain.R;
import org.dromara.common.log.annotation.Log;
import org.dromara.common.log.enums.BusinessType;
import org.dromara.common.mybatis.core.page.PageQuery;
import org.dromara.common.redis.annotation.RepeatSubmit;
import org.dromara.common.web.core.BaseController;
import org.dromara.system.domain.bo.EduLessonBo;
import org.dromara.system.domain.vo.EduLessonVo;
import org.dromara.system.service.IEduLessonService;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 教学实验室课例接口。 */
@Validated
@RequiredArgsConstructor
@RestController
@RequestMapping("/teaching/lesson")
public class EduLessonController extends BaseController {

    private final IEduLessonService lessonService;

    /** 免登录教学入口，仅提供公开课例。 */
    @SaIgnore
    @GetMapping("/published")
    public R<List<EduLessonVo>> published() {
        return R.ok(lessonService.queryPublished());
    }

    /** 管理课例分页列表。 */
    @SaCheckPermission("teaching:lesson:list")
    @GetMapping("/list")
    public R<PageResult<EduLessonVo>> list(PageQuery pageQuery) {
        return R.ok(lessonService.queryPageList(pageQuery));
    }

    /** 编辑课例或调整发布状态。 */
    @SaCheckPermission("teaching:lesson:edit")
    @Log(title = "实验课例", businessType = BusinessType.UPDATE)
    @RepeatSubmit
    @PutMapping
    public R<Void> edit(@Validated @RequestBody EduLessonBo bo) {
        return toAjax(lessonService.updateByBo(bo));
    }
}
