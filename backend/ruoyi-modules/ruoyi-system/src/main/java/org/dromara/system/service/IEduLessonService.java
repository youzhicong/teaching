package org.dromara.system.service;

import org.dromara.common.core.domain.PageResult;
import org.dromara.common.mybatis.core.page.PageQuery;
import org.dromara.system.domain.bo.EduLessonBo;
import org.dromara.system.domain.vo.EduLessonVo;

import java.util.List;

/** 课例目录管理。 */
public interface IEduLessonService {

    /** 获取已发布的课例。 */
    List<EduLessonVo> queryPublished();

    /** 后台分页，包含未发布课例。 */
    PageResult<EduLessonVo> queryPageList(PageQuery pageQuery);

    /** 更新教学内容和发布状态，返回是否成功。 */
    boolean updateByBo(EduLessonBo bo);
}
